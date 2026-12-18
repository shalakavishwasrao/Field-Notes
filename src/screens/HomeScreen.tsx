import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Visit, Outcome, VisitStatus, Shop } from '../types';
import { loadVisits, saveVisits } from '../storage/visitStorage';
import { loadShops, saveShops } from '../storage/shopStorage';
import { syncVisit } from '../services/syncService';
import { VisitCard } from '../components/VisitCard';
import { getLocalDateKey } from '../utils/visitDate';

const outcomes: Outcome[] = ['Interested', 'Follow-up', 'Not Interested', 'Closed'];
const todayKey = () => getLocalDateKey(new Date());
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;

export default function HomeScreen() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<'list'|'form'|'directory'|'shopForm'|'shopDetails'>('list');
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [shop, setShop] = useState('');
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [activeShop, setActiveShop] = useState<Shop | null>(null);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [shopAddress, setShopAddress] = useState('');
  const [shopContact, setShopContact] = useState('');
  const [shopSearch, setShopSearch] = useState('');
  const [outcome, setOutcome] = useState<Outcome>('Interested');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    Promise.all([loadVisits(), loadShops()])
      .then(([loadedVisits, loadedShops]) => { setVisits(loadedVisits); setShops(loadedShops); })
      .catch(() => Alert.alert('Could not load field notes', 'Please restart the app and try again.'))
      .finally(() => setReady(true));
  }, []);
  const persist = useCallback(async (next: Visit[]) => { setVisits(next); await saveVisits(next); }, []);
  const todayVisits = useMemo(() => visits.filter(v => v.dateKey === todayKey()).sort((a,b) => b.createdAt - a.createdAt), [visits]);
  const matchingVisits = useMemo(() => {
    if (!activeShop) return [];
    return visits.filter(visit => visit.shopId === activeShop.id ||
      (!visit.shopId && visit.shopName.trim().toLocaleLowerCase() === activeShop.name.trim().toLocaleLowerCase()))
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [activeShop, visits]);
  const filteredShops = useMemo(() => {
    const query = shopSearch.trim().toLocaleLowerCase();
    return shops.filter(item => !query || `${item.name} ${item.address} ${item.contact}`.toLocaleLowerCase().includes(query));
  }, [shopSearch, shops]);

  const runSync = useCallback(async () => {
    if (syncing || offline) return;
    setSyncing(true);
    let current = visits;
    const targets = current.filter(v => v.status === 'Pending' || v.status === 'Failed');
    try {
      for (const target of targets) {
        current = current.map(v => v.id === target.id ? { ...v, status: 'Syncing' as VisitStatus } : v);
        await persist(current);
        try {
          await syncVisit(offline);
          current = current.map(v => v.id === target.id ? { ...v, status: 'Synced' as VisitStatus, lastError: undefined } : v);
        } catch {
          current = current.map(v => v.id === target.id ? { ...v, status: 'Failed' as VisitStatus, retryCount: v.retryCount + 1, lastError: 'Could not sync. Try again when connected.' } : v);
        }
        await persist(current);
      }
    } finally { setSyncing(false); }
  }, [offline, persist, syncing, visits]);

  // New visits sync as soon as we're online; failures stay visible until the
  // user chooses Sync now, making retries deliberate and easy to demonstrate.
  useEffect(() => { if (!offline && ready && visits.some(v => v.status === 'Pending')) void runSync(); }, [offline, ready, visits, runSync]);

  const resetVisitForm = () => {
    setShop('');
    setSelectedShopId(null);
    setOutcome('Interested');
    setNotes('');
  };
  const addVisit = async () => {
    const selectedShop = shops.find(item => item.id === selectedShopId);
    const name = selectedShop ? selectedShop.name : shop.trim();
    if (!name) return;
    const now = Date.now();
    let shopId = selectedShop?.id;
    if (!shopId) {
      const existing = shops.find(item => item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase());
      if (existing) shopId = existing.id;
      else {
        const newShop: Shop = { id: makeId(), name, address: '', contact: '' };
        try {
          await saveShops([newShop, ...shops]);
          setShops([newShop, ...shops]);
          shopId = newShop.id;
        } catch {
          Alert.alert('Could not save shop', 'Your visit was not saved. Please try again.');
          return;
        }
      }
    }
    const visit: Visit = { id: makeId(), shopId, shopName: name, outcome, notes: notes.trim(), createdAt: now, dateKey: todayKey(), status: 'Pending', retryCount: 0 };
    try {
      await saveVisits([visit, ...visits]);
      setVisits([visit, ...visits]);
      resetVisitForm();
      setScreen('list');
    } catch {
      Alert.alert('Could not save visit', 'Please try again.');
    }
  };

  const openNewShopForm = () => {
    setEditingShopId(null);
    setShop('');
    setShopAddress('');
    setShopContact('');
    setScreen('shopForm');
  };
  const openEditShopForm = (item: Shop) => {
    setEditingShopId(item.id);
    setShop(item.name);
    setShopAddress(item.address);
    setShopContact(item.contact);
    setScreen('shopForm');
  };
  const saveShop = async () => {
    const name = shop.trim();
    if (!name) return;
    const item: Shop = { id: editingShopId || makeId(), name, address: shopAddress.trim(), contact: shopContact.trim() };
    const next = editingShopId ? shops.map(existing => existing.id === item.id ? item : existing) : [item, ...shops];
    try {
      await saveShops(next);
      setShops(next);
      setActiveShop(item);
      setScreen(editingShopId ? 'shopDetails' : 'directory');
      setShop('');
      setShopAddress('');
      setShopContact('');
    } catch {
      Alert.alert('Could not save shop', 'Please try again.');
    }
  };

  if (!ready) return <SafeAreaView style={styles.safe}><View style={styles.loading}><ActivityIndicator color="#18785d"/><Text style={styles.muted}>Loading your visits…</Text></View></SafeAreaView>;
  return <SafeAreaView style={styles.safe}><StatusBar barStyle="dark-content"/>
    <View style={styles.header}>
      <View style={styles.brand}><View style={styles.mark}><Text style={styles.markText}>F</Text></View><View><Text style={styles.brandTitle}>Field Notes</Text><Text style={styles.brandSub}>FIELD VISIT LOG</Text></View></View>
      <View style={styles.offlineRow}><View style={[styles.dot, offline && styles.dotOffline]}/><Text style={styles.offlineLabel}>Offline mode</Text><Switch value={offline} onValueChange={setOffline} trackColor={{false:'#d4ddd7',true:'#8ac8ae'}} thumbColor={offline?'#18785d':'#fff'} /></View>
    </View>
    {screen === 'list' ? <View style={styles.content}>
      <View style={styles.titleRow}><View><Text style={styles.eyebrow}>YOUR FIELDWORK</Text><Text style={styles.heading}>Today's visits</Text><Text style={styles.dateText}>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text></View><View style={styles.countBubble}><Text style={styles.count}>{todayVisits.length}</Text><Text style={styles.countLabel}>VISITS</Text></View></View>
      <View style={styles.actions}><Pressable onPress={() => { resetVisitForm(); setScreen('form'); }} style={styles.addButton}><Text style={styles.addButtonText}>＋  Log a visit</Text></Pressable><Pressable onPress={() => { setShopSearch(''); setScreen('directory'); }} style={styles.directoryButton}><Text style={styles.directoryButtonText}>Shops</Text></Pressable><Pressable onPress={runSync} disabled={syncing || offline || !visits.some(v=>v.status==='Pending'||v.status==='Failed')} style={[styles.syncButton,(syncing||offline||!visits.some(v=>v.status==='Pending'||v.status==='Failed'))&&styles.disabled]}>{syncing?<ActivityIndicator size="small" color="#18785d"/>:<Text style={styles.syncIcon}>↻</Text>}<Text style={styles.syncText}>{syncing?'Syncing…':'Sync now'}</Text></Pressable></View>
      {offline&&<View style={styles.offlineBanner}><Text style={styles.bannerIcon}>⌁</Text><Text style={styles.bannerText}>Offline mode is on. Visits will stay saved here until you reconnect.</Text></View>}
      <FlatList data={todayVisits} keyExtractor={item=>item.id} renderItem={({item})=><VisitCard visit={item}/>} contentContainerStyle={todayVisits.length?styles.list:styles.emptyList} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>▧</Text><Text style={styles.emptyTitle}>No visits logged yet</Text><Text style={styles.emptyBody}>Your shop visits will show up here, even when you're offline.</Text><Pressable onPress={()=>setScreen('form')}><Text style={styles.emptyLink}>Log your first visit →</Text></Pressable></View>} showsVerticalScrollIndicator={false}/>
      <View style={styles.footer}><Text style={styles.footerDot}>●</Text><Text style={styles.footerText}>Saved on this device</Text><Text style={styles.footerSep}>·</Text><Text style={styles.footerText}>{visits.filter(v=>v.status==='Pending'||v.status==='Failed').length} waiting to sync</Text></View>
    </View> : screen === 'form' ? <KeyboardAvoidingView style={styles.content} behavior={Platform.OS==='ios'?'padding':undefined}>
      <Pressable style={styles.back} onPress={()=>setScreen('list')}><Text style={styles.backText}>‹  All visits</Text></Pressable><Text style={styles.eyebrow}>NEW FIELD NOTE</Text><Text style={styles.heading}>Log a visit</Text><Text style={styles.formIntro}>Your visit saves on this device and syncs when you're back online.</Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.label}>SHOP <Text style={styles.required}>*</Text></Text>
        {shops.length > 0 && <View style={styles.shopChoices}>{shops.map(item=><Pressable key={item.id} onPress={()=>{setSelectedShopId(item.id);setShop('');}} style={[styles.shopChoice,selectedShopId===item.id&&styles.shopChoiceSelected]}><Text style={[styles.shopChoiceName,selectedShopId===item.id&&styles.shopChoiceNameSelected]}>{item.name}</Text>{item.address?<Text style={styles.shopChoiceMeta} numberOfLines={1}>{item.address}</Text>:null}</Pressable>)}</View>}
        <Pressable onPress={()=>{setSelectedShopId(null);setShop('');}} style={[styles.newShopOption,!selectedShopId&&styles.newShopOptionSelected]}><Text style={[styles.newShopText,!selectedShopId&&styles.newShopTextSelected]}>＋  Enter a new shop</Text></Pressable>
        {!selectedShopId&&<TextInput style={styles.input} placeholder="e.g. Green Market" placeholderTextColor="#9aa69e" value={shop} onChangeText={setShop} autoCapitalize="words" returnKeyType="next" />}
        <Text style={styles.label}>VISIT OUTCOME</Text><View style={styles.outcomes}>{outcomes.map(o=><Pressable key={o} onPress={()=>setOutcome(o)} style={[styles.outcomeChip,outcome===o&&styles.outcomeSelected]}><Text style={[styles.outcomeText,outcome===o&&styles.outcomeTextSelected]}>{o}</Text></Pressable>)}</View>
        <Text style={styles.label}>NOTES <Text style={styles.optional}>OPTIONAL</Text></Text><TextInput style={[styles.input,styles.notesInput]} placeholder="Anything worth remembering?" placeholderTextColor="#9aa69e" value={notes} onChangeText={setNotes} multiline textAlignVertical="top" />
      </ScrollView>
      <Pressable onPress={addVisit} disabled={!selectedShopId&&!shop.trim()} style={[styles.saveButton,!selectedShopId&&!shop.trim()&&styles.saveDisabled]}><Text style={styles.saveText}>Save visit</Text><Text style={styles.saveArrow}>→</Text></Pressable>
    </KeyboardAvoidingView> : screen === 'directory' ? <View style={styles.content}>
      <Pressable style={styles.back} onPress={()=>setScreen('list')}><Text style={styles.backText}>‹  Today's visits</Text></Pressable>
      <View style={styles.directoryHeading}><View><Text style={styles.eyebrow}>YOUR CONTACTS</Text><Text style={styles.heading}>Shop directory</Text><Text style={styles.dateText}>{shops.length} {shops.length===1?'shop':'shops'} saved</Text></View><Pressable style={styles.smallAddButton} onPress={openNewShopForm}><Text style={styles.smallAddText}>＋ Add</Text></Pressable></View>
      <TextInput style={styles.searchInput} placeholder="Search shops" placeholderTextColor="#9aa69e" value={shopSearch} onChangeText={setShopSearch}/>
      <FlatList data={filteredShops} keyExtractor={item=>item.id} contentContainerStyle={filteredShops.length?styles.directoryList:styles.emptyList} showsVerticalScrollIndicator={false} renderItem={({item})=>{
        const history = visits.filter(visit=>visit.shopId===item.id||(!visit.shopId&&visit.shopName.trim().toLocaleLowerCase()===item.name.trim().toLocaleLowerCase()));
        return <Pressable style={styles.directoryCard} onPress={()=>{setActiveShop(item);setScreen('shopDetails');}}>
          <View style={styles.directoryCardTop}><Text style={styles.directoryName}>{item.name}</Text><Text style={styles.visitCount}>{history.length} {history.length===1?'visit':'visits'} ›</Text></View>
          {item.address?<Text style={styles.directoryMeta}>{item.address}</Text>:null}
          {item.contact?<Text style={styles.directoryMeta}>{item.contact}</Text>:null}
          {!item.address&&!item.contact?<Text style={styles.directoryHint}>Add address and contact details</Text>:null}
        </Pressable>;
      }} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>⌖</Text><Text style={styles.emptyTitle}>{shopSearch?'No shops found':'No shops saved yet'}</Text><Text style={styles.emptyBody}>{shopSearch?'Try a different search.':'Shops you add or visit will be saved here for next time.'}</Text>{!shopSearch&&<Pressable onPress={openNewShopForm}><Text style={styles.emptyLink}>Add your first shop →</Text></Pressable>}</View>}/>
    </View> : screen === 'shopDetails' && activeShop ? <View style={styles.content}>
      <Pressable style={styles.back} onPress={()=>setScreen('directory')}><Text style={styles.backText}>‹  Shop directory</Text></Pressable>
      <View style={styles.directoryHeading}><View style={styles.detailTitle}><Text style={styles.eyebrow}>SHOP DETAILS</Text><Text style={styles.heading}>{activeShop.name}</Text></View><Pressable style={styles.smallAddButton} onPress={()=>openEditShopForm(activeShop)}><Text style={styles.smallAddText}>Edit</Text></Pressable></View>
      {activeShop.address?<Text style={styles.detailMeta}>{activeShop.address}</Text>:null}
      {activeShop.contact?<Text style={styles.detailMeta}>{activeShop.contact}</Text>:null}
      <Text style={styles.historyHeading}>VISIT HISTORY · {matchingVisits.length}</Text>
      <FlatList data={matchingVisits} keyExtractor={item=>item.id} contentContainerStyle={matchingVisits.length?styles.directoryList:styles.emptyList} showsVerticalScrollIndicator={false} renderItem={({item})=><View style={styles.historyCard}><View style={styles.historyTop}><Text style={styles.historyDate}>{new Date(item.createdAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</Text><Text style={styles.historyOutcome}>{item.outcome}</Text></View>{item.notes?<Text style={styles.historyNotes}>{item.notes}</Text>:null}</View>} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>No visits yet</Text><Text style={styles.emptyBody}>Visits logged for this shop will appear here.</Text></View>}/>
    </View> : <KeyboardAvoidingView style={styles.content} behavior={Platform.OS==='ios'?'padding':undefined}>
      <Pressable style={styles.back} onPress={()=>setScreen(editingShopId?'shopDetails':'directory')}><Text style={styles.backText}>‹  {editingShopId?'Shop details':'Shop directory'}</Text></Pressable>
      <Text style={styles.eyebrow}>{editingShopId?'UPDATE YOUR CONTACTS':'YOUR CONTACTS'}</Text><Text style={styles.heading}>{editingShopId?'Edit shop':'Add a shop'}</Text><Text style={styles.formIntro}>Keep the shop's details handy for your next visit.</Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.label}>SHOP NAME <Text style={styles.required}>*</Text></Text><TextInput style={styles.input} placeholder="e.g. Green Market" placeholderTextColor="#9aa69e" value={shop} onChangeText={setShop} autoCapitalize="words" returnKeyType="next"/>
        <Text style={styles.label}>ADDRESS <Text style={styles.optional}>OPTIONAL</Text></Text><TextInput style={styles.input} placeholder="Street, city" placeholderTextColor="#9aa69e" value={shopAddress} onChangeText={setShopAddress} autoCapitalize="words" returnKeyType="next"/>
        <Text style={styles.label}>CONTACT DETAILS <Text style={styles.optional}>OPTIONAL</Text></Text><TextInput style={styles.input} placeholder="Phone or email" placeholderTextColor="#9aa69e" value={shopContact} onChangeText={setShopContact} autoCapitalize="none" keyboardType="default"/>
      </ScrollView>
      <Pressable onPress={saveShop} disabled={!shop.trim()} style={[styles.saveButton,!shop.trim()&&styles.saveDisabled]}><Text style={styles.saveText}>{editingShopId?'Save changes':'Save shop'}</Text><Text style={styles.saveArrow}>→</Text></Pressable>
    </KeyboardAvoidingView>}
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:'#f5f7f4'},loading:{flex:1,alignItems:'center',justifyContent:'center',gap:12,backgroundColor:'#f5f7f4'},
  header:{paddingHorizontal:22,paddingTop:12,paddingBottom:14,borderBottomWidth:1,borderBottomColor:'#e7ece8',flexDirection:'row',justifyContent:'space-between',alignItems:'center'},brand:{flexDirection:'row',alignItems:'center',gap:10},mark:{width:36,height:36,borderRadius:12,backgroundColor:'#18785d',alignItems:'center',justifyContent:'center'},markText:{color:'#fff',fontSize:18,fontWeight:'800'},brandTitle:{fontSize:14,fontWeight:'700',color:'#173d31'},brandSub:{fontSize:9,fontWeight:'700',letterSpacing:1.5,color:'#87958c',marginTop:2},offlineRow:{flexDirection:'row',alignItems:'center',gap:6},offlineLabel:{fontSize:11,fontWeight:'600',color:'#56665d'},dot:{width:7,height:7,borderRadius:4,backgroundColor:'#36a878'},dotOffline:{backgroundColor:'#e39b42'},
  content:{flex:1,paddingHorizontal:22,paddingTop:22},titleRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:18},eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.8,color:'#718279',marginBottom:7},heading:{fontSize:28,fontWeight:'800',letterSpacing:-.8,color:'#173d31'},dateText:{fontSize:13,color:'#839087',marginTop:5},countBubble:{width:54,height:54,borderRadius:18,backgroundColor:'#e6f1eb',alignItems:'center',justifyContent:'center'},count:{fontSize:19,fontWeight:'800',color:'#18785d'},countLabel:{fontSize:8,fontWeight:'800',letterSpacing:1,color:'#638575'},
  actions:{flexDirection:'row',gap:8,marginBottom:16,alignItems:'center'},addButton:{flex:1,backgroundColor:'#18785d',height:48,borderRadius:14,alignItems:'center',justifyContent:'center'},addButtonText:{color:'#fff',fontSize:14,fontWeight:'700'},directoryButton:{height:48,paddingHorizontal:12,borderRadius:14,borderWidth:1,borderColor:'#dbe5de',backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},directoryButtonText:{fontSize:12,fontWeight:'700',color:'#315b49'},syncButton:{height:48,paddingHorizontal:12,borderRadius:14,borderWidth:1,borderColor:'#dbe5de',backgroundColor:'#fff',flexDirection:'row',alignItems:'center',gap:5},syncIcon:{fontSize:19,color:'#18785d'},syncText:{fontSize:12,fontWeight:'700',color:'#315b49'},disabled:{opacity:.45},
  offlineBanner:{backgroundColor:'#fff4e4',borderColor:'#f2dfc2',borderWidth:1,borderRadius:12,padding:12,flexDirection:'row',gap:9,alignItems:'center',marginBottom:13},bannerIcon:{fontSize:18,color:'#bd7a22'},bannerText:{flex:1,fontSize:12,color:'#7d5a2b',lineHeight:17},list:{paddingBottom:12},emptyList:{flexGrow:1,justifyContent:'center',paddingBottom:50},empty:{alignItems:'center',paddingHorizontal:25},emptyIcon:{fontSize:37,color:'#b8c9bf',marginBottom:13},emptyTitle:{fontSize:17,fontWeight:'700',color:'#244b3b'},emptyBody:{textAlign:'center',fontSize:13,lineHeight:19,color:'#859188',marginTop:7,maxWidth:260},emptyLink:{fontSize:13,fontWeight:'700',color:'#18785d',marginTop:17},footer:{height:42,borderTopWidth:1,borderTopColor:'#e7ece8',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7},footerDot:{fontSize:9,color:'#36a878'},footerText:{fontSize:10,color:'#819087'},footerSep:{color:'#bac5bd'},muted:{color:'#819087',fontSize:13},
  back:{marginBottom:22,alignSelf:'flex-start'},backText:{fontSize:14,fontWeight:'700',color:'#47735f'},formIntro:{fontSize:13,lineHeight:19,color:'#839087',marginTop:7,maxWidth:300},form:{paddingTop:10,paddingBottom:20},label:{fontSize:10,fontWeight:'800',letterSpacing:1.4,color:'#66766d',marginBottom:9,marginTop:18},required:{color:'#d5684d'},optional:{fontSize:9,color:'#a2ada5',letterSpacing:1},input:{height:50,borderWidth:1,borderColor:'#dfe7e1',borderRadius:13,backgroundColor:'#fff',paddingHorizontal:15,fontSize:14,color:'#203c30'},outcomes:{flexDirection:'row',flexWrap:'wrap',gap:8},outcomeChip:{paddingHorizontal:13,paddingVertical:10,borderRadius:12,borderWidth:1,borderColor:'#dfe7e1',backgroundColor:'#fff'},outcomeSelected:{backgroundColor:'#e7f2ec',borderColor:'#8ebba3'},outcomeText:{fontSize:12,fontWeight:'600',color:'#69786f'},outcomeTextSelected:{color:'#18785d'},notesInput:{height:112,paddingTop:14},saveButton:{height:52,backgroundColor:'#18785d',borderRadius:15,flexDirection:'row',alignItems:'center',justifyContent:'center',marginBottom:13,gap:10},saveDisabled:{opacity:.48},saveText:{fontSize:15,fontWeight:'700',color:'#fff'},saveArrow:{fontSize:18,color:'#fff'},
  shopChoices:{gap:8},shopChoice:{padding:12,borderRadius:12,borderWidth:1,borderColor:'#dfe7e1',backgroundColor:'#fff'},shopChoiceSelected:{borderColor:'#8ebba3',backgroundColor:'#e7f2ec'},shopChoiceName:{fontSize:13,fontWeight:'700',color:'#315b49'},shopChoiceNameSelected:{color:'#18785d'},shopChoiceMeta:{fontSize:11,color:'#839087',marginTop:3},newShopOption:{paddingVertical:12,alignItems:'center',borderRadius:12,borderWidth:1,borderColor:'#dfe7e1',marginTop:8},newShopOptionSelected:{borderColor:'#8ebba3',backgroundColor:'#e7f2ec'},newShopText:{fontSize:12,fontWeight:'700',color:'#66766d'},newShopTextSelected:{color:'#18785d'},
  directoryHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:16},smallAddButton:{height:40,paddingHorizontal:14,borderRadius:12,backgroundColor:'#18785d',alignItems:'center',justifyContent:'center'},smallAddText:{fontSize:12,fontWeight:'700',color:'#fff'},searchInput:{height:46,borderWidth:1,borderColor:'#dfe7e1',borderRadius:13,backgroundColor:'#fff',paddingHorizontal:14,fontSize:14,color:'#203c30',marginBottom:14},directoryList:{paddingBottom:12},directoryCard:{padding:15,marginBottom:10,borderRadius:15,borderWidth:1,borderColor:'#e7ece8',backgroundColor:'#fff'},directoryCardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},directoryName:{flex:1,fontSize:15,fontWeight:'700',color:'#203d31'},visitCount:{fontSize:11,fontWeight:'700',color:'#18785d'},directoryMeta:{fontSize:12,color:'#6e7f74',marginTop:7},directoryHint:{fontSize:11,color:'#9aa69e',marginTop:7},detailTitle:{flex:1},detailMeta:{fontSize:13,color:'#6e7f74',marginBottom:6},historyHeading:{fontSize:10,fontWeight:'800',letterSpacing:1.4,color:'#718279',marginTop:24,marginBottom:12},historyCard:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e7ece8',borderRadius:14,padding:14,marginBottom:9},historyTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},historyDate:{fontSize:12,fontWeight:'700',color:'#315b49'},historyOutcome:{fontSize:11,fontWeight:'700',color:'#18785d'},historyNotes:{fontSize:12,color:'#6e7f74',marginTop:8,lineHeight:17}
});
