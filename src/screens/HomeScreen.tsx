import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Visit, Outcome, VisitStatus, Shop, VisitLocation, DailyPlan } from '../types';
import { loadVisits, saveVisits } from '../storage/visitStorage';
import { loadShops, saveShops } from '../storage/shopStorage';
import { loadDailyPlans, saveDailyPlans } from '../storage/dailyPlanStorage';
import { syncVisit } from '../services/syncService';
import { VisitCard } from '../components/VisitCard';
import { DailyRouteSummary } from '../components/DailyRouteSummary';
import DailyPlanScreen from './DailyPlanScreen';
import { getLocalDateKey } from '../utils/visitDate';
import { filterVisits, VisitOutcomeFilter } from '../utils/visitSearch';
import { getDueFollowUps } from '../utils/followUp';
import { scheduleFollowUpReminder } from '../services/reminderService';
import { captureVisitLocation } from '../services/locationService';
import { combineVisitNotes } from '../utils/noteTemplates';
import { formatProductInterest, normalizeProductInterests, ProductInterestDraft } from '../utils/visitProducts';

const outcomes: Outcome[] = ['Interested', 'Follow-up', 'Not Interested', 'Closed'];
const noteTemplates = ['Owner unavailable', 'Asked for a price list', 'Call back later', 'Needs more information'];
const todayKey = () => getLocalDateKey(new Date());
const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
const newProductDraft = (): ProductInterestDraft => ({
  id: makeId(),
  productName: '',
  quantity: '',
  unit: '',
  sampleRequested: false,
  orderInterest: false,
});
const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};
const parseDateKey = (dateKey: string) => {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
};

export default function HomeScreen() {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [dailyPlans, setDailyPlans] = useState<DailyPlan[]>([]);
  const [ready, setReady] = useState(false);
  const [currentDateKey, setCurrentDateKey] = useState(todayKey);
  const [screen, setScreen] = useState<'list'|'route'|'history'|'form'|'directory'|'shopForm'|'shopDetails'>('list');
  const [offline, setOffline] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [shop, setShop] = useState('');
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null);
  const [activeShop, setActiveShop] = useState<Shop | null>(null);
  const [editingShopId, setEditingShopId] = useState<string | null>(null);
  const [shopAddress, setShopAddress] = useState('');
  const [shopContact, setShopContact] = useState('');
  const [shopSearch, setShopSearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [historyDate, setHistoryDate] = useState('');
  const [historyOutcome, setHistoryOutcome] = useState<VisitOutcomeFilter>('All');
  const [outcome, setOutcome] = useState<Outcome>('Interested');
  const [followUpDate, setFollowUpDate] = useState('');
  const [pickerDate, setPickerDate] = useState(new Date());
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [visitLocation, setVisitLocation] = useState<VisitLocation | null>(null);
  const [capturingLocation, setCapturingLocation] = useState(false);
  const [selectedNoteTemplates, setSelectedNoteTemplates] = useState<string[]>([]);
  const [productDrafts, setProductDrafts] = useState<ProductInterestDraft[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    Promise.all([loadVisits(), loadShops(), loadDailyPlans()])
      .then(([loadedVisits, loadedShops, loadedPlans]) => { setVisits(loadedVisits); setShops(loadedShops); setDailyPlans(loadedPlans); })
      .catch(() => Alert.alert('Could not load field notes', 'Please restart the app and try again.'))
      .finally(() => setReady(true));
  }, []);
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateKey(previous => {
        const current = todayKey();
        return current === previous ? previous : current;
      });
    }, 60_000);
    return () => clearInterval(timer);
  }, []);
  const persist = useCallback(async (next: Visit[]) => { setVisits(next); await saveVisits(next); }, []);
  const persistDailyPlan = useCallback(async (nextPlan: DailyPlan) => {
    const nextPlans = [...dailyPlans.filter(plan => plan.dateKey !== nextPlan.dateKey), nextPlan];
    await saveDailyPlans(nextPlans);
    setDailyPlans(nextPlans);
  }, [dailyPlans]);
  const todayVisits = useMemo(() => visits.filter(v => v.dateKey === currentDateKey).sort((a,b) => b.createdAt - a.createdAt), [currentDateKey, visits]);
  const dueFollowUps = useMemo(() => getDueFollowUps(visits, currentDateKey), [currentDateKey, visits]);
  const todayPlan = useMemo(
    () => dailyPlans.find(plan => plan.dateKey === currentDateKey) || { dateKey: currentDateKey, target: 5, stops: [] },
    [currentDateKey, dailyPlans],
  );
  const historyVisits = useMemo(
    () => filterVisits(visits, historySearch, historyDate, historyOutcome),
    [historyDate, historyOutcome, historySearch, visits],
  );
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

  const togglePlannedStop = async (shopId: string) => {
    const nextPlan: DailyPlan = {
      ...todayPlan,
      stops: todayPlan.stops.map(stop => stop.shopId === shopId
        ? { ...stop, completed: !stop.completed }
        : stop),
    };
    try {
      await persistDailyPlan(nextPlan);
    } catch {
      Alert.alert('Could not update route', 'Please try marking the stop complete again.');
    }
  };

  // New visits sync as soon as we're online; failures stay visible until the
  // user chooses Sync now, making retries deliberate and easy to demonstrate.
  useEffect(() => { if (!offline && ready && visits.some(v => v.status === 'Pending')) void runSync(); }, [offline, ready, visits, runSync]);

  const resetVisitForm = () => {
    setShop('');
    setSelectedShopId(null);
    setOutcome('Interested');
    setFollowUpDate('');
    setVisitLocation(null);
    setSelectedNoteTemplates([]);
    setProductDrafts([]);
    setNotes('');
  };
  const toggleNoteTemplate = (template: string) => {
    setSelectedNoteTemplates(selected => selected.includes(template)
      ? selected.filter(item => item !== template)
      : [...selected, template]);
  };
  const updateProductDraft = (id: string, updates: Partial<Omit<ProductInterestDraft, 'id'>>) => {
    setProductDrafts(current => current.map(item => item.id === id ? { ...item, ...updates } : item));
  };
  const addVisitLocation = async () => {
    if (capturingLocation) return;
    setCapturingLocation(true);
    try {
      const location = await captureVisitLocation();
      if (!location) {
        Alert.alert('Location permission not granted', 'This visit can still be saved without a location.');
        return;
      }
      setVisitLocation(location);
    } catch {
      Alert.alert('Could not capture location', 'Check that device location services are enabled. You can still save the visit without GPS.');
    } finally {
      setCapturingLocation(false);
    }
  };
  const addVisit = async () => {
    const selectedShop = shops.find(item => item.id === selectedShopId);
    const name = selectedShop ? selectedShop.name : shop.trim();
    if (!name) return;
    const productResult = normalizeProductInterests(productDrafts);
    if (!productResult.valid) {
      Alert.alert('Check product details', productResult.message);
      return;
    }
    if (outcome === 'Follow-up' && !followUpDate) {
      Alert.alert('Choose a follow-up date', 'Select when you want to follow up with this shop.');
      return;
    }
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
    const visit: Visit = { id: makeId(), shopId, shopName: name, outcome, followUpDate: outcome === 'Follow-up' ? followUpDate : undefined, location: visitLocation || undefined, products: productResult.products.length ? productResult.products : undefined, notes: combineVisitNotes(selectedNoteTemplates, notes), createdAt: now, dateKey: todayKey(), status: 'Pending', retryCount: 0 };
    try {
      await saveVisits([visit, ...visits]);
      setVisits([visit, ...visits]);
      resetVisitForm();
      setScreen('list');
      if (visit.followUpDate) {
        try {
          const scheduled = await scheduleFollowUpReminder(visit);
          if (!scheduled) Alert.alert('Visit saved without a notification', 'Enable notifications in your device settings to receive follow-up reminders. Due follow-ups will still appear in the app.');
        } catch {
          Alert.alert('Visit saved, reminder not scheduled', 'Due follow-ups will still appear in the app. Check your device notification settings to allow reminders.');
        }
      }
    } catch {
      Alert.alert('Could not save visit', 'Please try again.');
    }
  };

  const openFollowUpDatePicker = () => {
    const initialDate = followUpDate ? parseDateKey(followUpDate) : startOfToday();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initialDate,
        mode: 'date',
        display: 'calendar',
        minimumDate: startOfToday(),
        onChange: (event, date) => {
          if (event.type === 'set' && date) setFollowUpDate(getLocalDateKey(date));
        },
      });
      return;
    }
    setPickerDate(initialDate);
    setDatePickerVisible(true);
  };
  const dueLabel = (dateKey: string) => {
    if (dateKey === currentDateKey) return 'Due today';
    const date = parseDateKey(dateKey).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    return dateKey < currentDateKey ? `Overdue · ${date}` : `Due ${date}`;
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
    <Modal visible={datePickerVisible} transparent animationType="fade" onRequestClose={()=>setDatePickerVisible(false)}>
      <View style={styles.modalBackdrop}><View style={styles.datePickerModal}>
        <Text style={styles.datePickerTitle}>Choose follow-up date</Text>
        <DateTimePicker value={pickerDate} mode="date" display="spinner" minimumDate={startOfToday()} onChange={(event,date)=>{if(event.type==='set'&&date)setPickerDate(date);}} />
        <View style={styles.datePickerActions}><Pressable onPress={()=>setDatePickerVisible(false)} style={styles.datePickerCancel}><Text style={styles.datePickerCancelText}>Cancel</Text></Pressable><Pressable onPress={()=>{setFollowUpDate(getLocalDateKey(pickerDate));setDatePickerVisible(false);}} style={styles.datePickerConfirm}><Text style={styles.datePickerConfirmText}>Use date</Text></Pressable></View>
      </View></View>
    </Modal>
    <View style={styles.header}>
      <View style={styles.brand}><View style={styles.mark}><Text style={styles.markText}>F</Text></View><View><Text style={styles.brandTitle}>Field Notes</Text><Text style={styles.brandSub}>FIELD VISIT LOG</Text></View></View>
      <View style={styles.offlineRow}><View style={[styles.dot, offline && styles.dotOffline]}/><Text style={styles.offlineLabel}>Offline mode</Text><Switch value={offline} onValueChange={setOffline} trackColor={{false:'#d4ddd7',true:'#8ac8ae'}} thumbColor={offline?'#18785d':'#fff'} /></View>
    </View>
    {screen === 'list' ? <View style={styles.content}>
      <View style={styles.titleRow}><View><Text style={styles.eyebrow}>YOUR FIELDWORK</Text><Text style={styles.heading}>Today's visits</Text><Text style={styles.dateText}>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</Text><Pressable onPress={()=>setScreen('history')}><Text style={styles.historyShortcut}>Browse all {visits.length} visits →</Text></Pressable></View><View style={styles.countBubble}><Text style={styles.count}>{todayVisits.length}</Text><Text style={styles.countLabel}>VISITS</Text></View></View>
      <View style={styles.actions}><Pressable onPress={() => { resetVisitForm(); setScreen('form'); }} style={styles.addButton}><Text style={styles.addButtonText}>＋  Log a visit</Text></Pressable><Pressable onPress={() => { setShopSearch(''); setScreen('directory'); }} style={styles.directoryButton}><Text style={styles.directoryButtonText}>Shops</Text></Pressable><Pressable onPress={runSync} disabled={syncing || offline || !visits.some(v=>v.status==='Pending'||v.status==='Failed')} style={[styles.syncButton,(syncing||offline||!visits.some(v=>v.status==='Pending'||v.status==='Failed'))&&styles.disabled]}>{syncing?<ActivityIndicator size="small" color="#18785d"/>:<Text style={styles.syncIcon}>↻</Text>}<Text style={styles.syncText}>{syncing?'Syncing…':'Sync now'}</Text></Pressable></View>
      {offline&&<View style={styles.offlineBanner}><Text style={styles.bannerIcon}>⌁</Text><Text style={styles.bannerText}>Offline mode is on. Visits will stay saved here until you reconnect.</Text></View>}
      <FlatList data={todayVisits} keyExtractor={item=>item.id} renderItem={({item})=><VisitCard visit={item}/>} contentContainerStyle={styles.list} ListHeaderComponent={<View><DailyRouteSummary plan={todayPlan} visits={todayVisits} onEdit={()=>setScreen('route')} onToggleStop={togglePlannedStop}/>{dueFollowUps.length>0&&<View style={styles.dueSection}><View style={styles.dueHeader}><Text style={styles.dueTitle}>Due follow-ups</Text><Text style={styles.dueCount}>{dueFollowUps.length}</Text></View>{dueFollowUps.map(item=><View key={item.id} style={styles.dueCard}><View style={styles.dueCardTop}><Text style={styles.dueShop} numberOfLines={1}>{item.shopName}</Text><Text style={styles.dueDate}>{dueLabel(item.followUpDate || '')}</Text></View>{item.notes?<Text style={styles.dueNotes} numberOfLines={2}>{item.notes}</Text>:null}</View>)}</View>}</View>} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>▧</Text><Text style={styles.emptyTitle}>{dueFollowUps.length?'No visits logged today':'No visits logged yet'}</Text><Text style={styles.emptyBody}>{dueFollowUps.length?'Your due follow-ups are listed above.':'Your shop visits will show up here, even when you’re offline.'}</Text><Pressable onPress={()=>setScreen('form')}><Text style={styles.emptyLink}>Log your first visit →</Text></Pressable></View>} showsVerticalScrollIndicator={false}/>
      <View style={styles.footer}><Text style={styles.footerDot}>●</Text><Text style={styles.footerText}>Saved on this device</Text><Text style={styles.footerSep}>·</Text><Text style={styles.footerText}>{visits.filter(v=>v.status==='Pending'||v.status==='Failed').length} waiting to sync</Text></View>
    </View> : screen === 'route' ? <DailyPlanScreen plan={todayPlan} shops={shops} onBack={()=>setScreen('list')} onSave={async nextPlan=>{await persistDailyPlan(nextPlan);setScreen('list');}}/> : screen === 'history' ? <View style={styles.content}>
      <Pressable style={styles.back} onPress={()=>setScreen('list')}><Text style={styles.backText}>‹  Today's visits</Text></Pressable>
      <View style={styles.historyTitle}><View><Text style={styles.eyebrow}>YOUR FIELDWORK</Text><Text style={styles.heading}>Visit history</Text></View><View style={styles.countBubble}><Text style={styles.count}>{historyVisits.length}</Text><Text style={styles.countLabel}>MATCHES</Text></View></View>
      <TextInput style={styles.searchInput} placeholder="Search shops, outcomes, dates, notes" placeholderTextColor="#9aa69e" value={historySearch} onChangeText={setHistorySearch} autoCapitalize="none" returnKeyType="search"/>
      <View style={styles.dateFilterRow}><TextInput style={[styles.searchInput,styles.dateFilterInput]} placeholder="Filter date (YYYY-MM-DD)" placeholderTextColor="#9aa69e" value={historyDate} onChangeText={setHistoryDate} autoCapitalize="none" returnKeyType="done"/><Pressable onPress={()=>{setHistorySearch('');setHistoryDate('');setHistoryOutcome('All');}} style={styles.clearFilters}><Text style={styles.clearFiltersText}>Clear</Text></Pressable></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.outcomeFilters}>{(['All',...outcomes] as VisitOutcomeFilter[]).map(item=><Pressable key={item} onPress={()=>setHistoryOutcome(item)} style={[styles.outcomeChip,historyOutcome===item&&styles.outcomeSelected]}><Text style={[styles.outcomeText,historyOutcome===item&&styles.outcomeTextSelected]}>{item}</Text></Pressable>)}</ScrollView>
      <FlatList data={historyVisits} keyExtractor={item=>item.id} renderItem={({item})=><VisitCard visit={item} showDate/>} contentContainerStyle={historyVisits.length?styles.list:styles.emptyList} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyIcon}>⌕</Text><Text style={styles.emptyTitle}>{visits.length?'No matching visits':'No past visits yet'}</Text><Text style={styles.emptyBody}>{visits.length?'Try changing your search or filters.':'Visits from all days will be available here.'}</Text></View>} showsVerticalScrollIndicator={false}/>
    </View> : screen === 'form' ? <KeyboardAvoidingView style={styles.content} behavior={Platform.OS==='ios'?'padding':undefined}>
      <Pressable style={styles.back} onPress={()=>setScreen('list')}><Text style={styles.backText}>‹  All visits</Text></Pressable><Text style={styles.eyebrow}>NEW FIELD NOTE</Text><Text style={styles.heading}>Log a visit</Text><Text style={styles.formIntro}>Your visit saves on this device and syncs when you're back online.</Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.label}>SHOP <Text style={styles.required}>*</Text></Text>
        {shops.length > 0 && <View style={styles.shopChoices}>{shops.map(item=><Pressable key={item.id} onPress={()=>{setSelectedShopId(item.id);setShop('');}} style={[styles.shopChoice,selectedShopId===item.id&&styles.shopChoiceSelected]}><Text style={[styles.shopChoiceName,selectedShopId===item.id&&styles.shopChoiceNameSelected]}>{item.name}</Text>{item.address?<Text style={styles.shopChoiceMeta} numberOfLines={1}>{item.address}</Text>:null}</Pressable>)}</View>}
        <Pressable onPress={()=>{setSelectedShopId(null);setShop('');}} style={[styles.newShopOption,!selectedShopId&&styles.newShopOptionSelected]}><Text style={[styles.newShopText,!selectedShopId&&styles.newShopTextSelected]}>＋  Enter a new shop</Text></Pressable>
        {!selectedShopId&&<TextInput style={styles.input} placeholder="e.g. Green Market" placeholderTextColor="#9aa69e" value={shop} onChangeText={setShop} autoCapitalize="words" returnKeyType="next" />}
        <Text style={styles.label}>VISIT OUTCOME</Text><View style={styles.outcomes}>{outcomes.map(o=><Pressable key={o} onPress={()=>setOutcome(o)} style={[styles.outcomeChip,outcome===o&&styles.outcomeSelected]}><Text style={[styles.outcomeText,outcome===o&&styles.outcomeTextSelected]}>{o}</Text></Pressable>)}</View>
        {outcome==='Follow-up'&&<><Text style={styles.label}>FOLLOW-UP DATE <Text style={styles.required}>*</Text></Text><Pressable onPress={openFollowUpDatePicker} style={styles.datePickerButton}><Text style={[styles.datePickerText,!followUpDate&&styles.datePickerPlaceholder]}>{followUpDate?parseDateKey(followUpDate).toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric',year:'numeric'}):'Choose a date'}</Text><Text style={styles.datePickerIcon}>▦</Text></Pressable><Text style={styles.dateHint}>Reminder at 9:00 AM local time; if today is selected after 9:00 AM, it arrives in about a minute.</Text></>}
        <Text style={styles.label}>QUICK NOTES <Text style={styles.optional}>OPTIONAL</Text></Text><View style={styles.noteTemplates}>{noteTemplates.map(template=>{
          const selected = selectedNoteTemplates.includes(template);
          return <Pressable key={template} onPress={()=>toggleNoteTemplate(template)} style={[styles.noteTemplate,selected&&styles.noteTemplateSelected]} accessibilityRole="checkbox" accessibilityState={{checked:selected}}><Text style={[styles.noteTemplateText,selected&&styles.noteTemplateTextSelected]}>{template}</Text></Pressable>;
        })}</View>
        <Text style={styles.label}>YOUR NOTES <Text style={styles.optional}>OPTIONAL</Text></Text><TextInput style={[styles.input,styles.notesInput]} placeholder="Add any other details…" placeholderTextColor="#9aa69e" value={notes} onChangeText={setNotes} multiline textAlignVertical="top" />
        <Text style={styles.label}>PRODUCT & ORDER DETAILS <Text style={styles.optional}>OPTIONAL</Text></Text>
        {productDrafts.map((product,index)=><View key={product.id} style={styles.productCard}>
          <View style={styles.productHeader}><Text style={styles.productTitle}>Product {index+1}</Text><Pressable onPress={()=>setProductDrafts(current=>current.filter(item=>item.id!==product.id))} accessibilityRole="button" accessibilityLabel={`Remove product ${index+1}`}><Text style={styles.removeProduct}>Remove</Text></Pressable></View>
          <TextInput style={styles.input} placeholder="Product name" placeholderTextColor="#9aa69e" value={product.productName} onChangeText={value=>updateProductDraft(product.id,{productName:value})} autoCapitalize="words" returnKeyType="next"/>
          <View style={styles.quantityRow}><TextInput style={[styles.input,styles.quantityInput]} placeholder="Quantity" placeholderTextColor="#9aa69e" value={product.quantity} onChangeText={value=>updateProductDraft(product.id,{quantity:value})} keyboardType="decimal-pad"/><TextInput style={[styles.input,styles.unitInput]} placeholder="Unit (e.g. cases)" placeholderTextColor="#9aa69e" value={product.unit} onChangeText={value=>updateProductDraft(product.id,{unit:value})} autoCapitalize="words"/></View>
          <View style={styles.productOptions}>
            <Pressable onPress={()=>updateProductDraft(product.id,{sampleRequested:!product.sampleRequested})} style={[styles.productOption,product.sampleRequested&&styles.productOptionSelected]} accessibilityRole="checkbox" accessibilityState={{checked:product.sampleRequested}}><Text style={[styles.productOptionText,product.sampleRequested&&styles.productOptionTextSelected]}>Sample requested</Text></Pressable>
            <Pressable onPress={()=>updateProductDraft(product.id,{orderInterest:!product.orderInterest})} style={[styles.productOption,product.orderInterest&&styles.productOptionSelected]} accessibilityRole="checkbox" accessibilityState={{checked:product.orderInterest}}><Text style={[styles.productOptionText,product.orderInterest&&styles.productOptionTextSelected]}>Interested in order</Text></Pressable>
          </View>
        </View>)}
        <Pressable onPress={()=>setProductDrafts(current=>[...current,newProductDraft()])} style={styles.addProductButton}><Text style={styles.addProductText}>＋ Add a product</Text></Pressable>
        <Text style={styles.label}>LOCATION <Text style={styles.optional}>OPTIONAL</Text></Text>
        {visitLocation ? <View style={styles.locationPreview}><View style={styles.locationInfo}><Text style={styles.locationTitle}>GPS location added</Text><Text style={styles.locationCoordinates}>{visitLocation.latitude.toFixed(5)}, {visitLocation.longitude.toFixed(5)}</Text></View><Pressable onPress={()=>setVisitLocation(null)} accessibilityRole="button" accessibilityLabel="Remove location"><Text style={styles.removeLocation}>Remove</Text></Pressable></View> : <Pressable onPress={addVisitLocation} disabled={capturingLocation} style={[styles.locationButton,capturingLocation&&styles.disabled]} accessibilityRole="button"><Text style={styles.locationButtonIcon}>⌖</Text>{capturingLocation?<ActivityIndicator size="small" color="#18785d"/>:<Text style={styles.locationButtonText}>Add GPS location</Text>}<Text style={styles.locationPrivacy}>Only when you choose</Text></Pressable>}
      </ScrollView>
      <Pressable onPress={addVisit} disabled={(!selectedShopId&&!shop.trim())||(outcome==='Follow-up'&&!followUpDate)} style={[styles.saveButton,((!selectedShopId&&!shop.trim())||(outcome==='Follow-up'&&!followUpDate))&&styles.saveDisabled]}><Text style={styles.saveText}>Save visit</Text><Text style={styles.saveArrow}>→</Text></Pressable>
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
      <FlatList data={matchingVisits} keyExtractor={item=>item.id} contentContainerStyle={matchingVisits.length?styles.directoryList:styles.emptyList} showsVerticalScrollIndicator={false} renderItem={({item})=><View style={styles.historyCard}><View style={styles.historyTop}><Text style={styles.historyDate}>{new Date(item.createdAt).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</Text><Text style={styles.historyOutcome}>{item.outcome}</Text></View>{item.products?.map((product,index)=><Text key={`${product.productName}-${index}`} style={styles.historyNotes}>{formatProductInterest(product)}</Text>)}{item.notes?<Text style={styles.historyNotes}>{item.notes}</Text>:null}</View>} ListEmptyComponent={<View style={styles.empty}><Text style={styles.emptyTitle}>No visits yet</Text><Text style={styles.emptyBody}>Visits logged for this shop will appear here.</Text></View>}/>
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
  directoryHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:16},smallAddButton:{height:40,paddingHorizontal:14,borderRadius:12,backgroundColor:'#18785d',alignItems:'center',justifyContent:'center'},smallAddText:{fontSize:12,fontWeight:'700',color:'#fff'},searchInput:{height:46,borderWidth:1,borderColor:'#dfe7e1',borderRadius:13,backgroundColor:'#fff',paddingHorizontal:14,fontSize:14,color:'#203c30',marginBottom:14},directoryList:{paddingBottom:12},directoryCard:{padding:15,marginBottom:10,borderRadius:15,borderWidth:1,borderColor:'#e7ece8',backgroundColor:'#fff'},directoryCardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},directoryName:{flex:1,fontSize:15,fontWeight:'700',color:'#203d31'},visitCount:{fontSize:11,fontWeight:'700',color:'#18785d'},directoryMeta:{fontSize:12,color:'#6e7f74',marginTop:7},directoryHint:{fontSize:11,color:'#9aa69e',marginTop:7},detailTitle:{flex:1},detailMeta:{fontSize:13,color:'#6e7f74',marginBottom:6},historyHeading:{fontSize:10,fontWeight:'800',letterSpacing:1.4,color:'#718279',marginTop:24,marginBottom:12},historyCard:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e7ece8',borderRadius:14,padding:14,marginBottom:9},historyTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},historyDate:{fontSize:12,fontWeight:'700',color:'#315b49'},historyOutcome:{fontSize:11,fontWeight:'700',color:'#18785d'},historyNotes:{fontSize:12,color:'#6e7f74',marginTop:8,lineHeight:17},
  historyShortcut:{fontSize:12,fontWeight:'700',color:'#18785d',marginTop:8},historyTitle:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:14},dateFilterRow:{flexDirection:'row',alignItems:'center',gap:10},dateFilterInput:{flex:1,marginBottom:12},clearFilters:{height:42,justifyContent:'center',paddingHorizontal:4,marginBottom:12},clearFiltersText:{fontSize:12,fontWeight:'700',color:'#18785d'},outcomeFilters:{flexDirection:'row',gap:8,paddingBottom:12},
  datePickerButton:{height:50,borderWidth:1,borderColor:'#dfe7e1',borderRadius:13,backgroundColor:'#fff',paddingHorizontal:15,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},datePickerText:{fontSize:14,color:'#203c30'},datePickerPlaceholder:{color:'#9aa69e'},datePickerIcon:{fontSize:18,color:'#18785d'},dateHint:{fontSize:11,color:'#839087',marginTop:7},
  modalBackdrop:{flex:1,backgroundColor:'rgba(19,40,30,0.42)',alignItems:'center',justifyContent:'center',padding:22},datePickerModal:{width:'100%',maxWidth:380,borderRadius:18,backgroundColor:'#fff',padding:18},datePickerTitle:{fontSize:17,fontWeight:'700',color:'#173d31',marginBottom:8},datePickerActions:{flexDirection:'row',justifyContent:'flex-end',gap:10,marginTop:10},datePickerCancel:{height:42,paddingHorizontal:14,justifyContent:'center'},datePickerCancelText:{fontSize:13,fontWeight:'700',color:'#66766d'},datePickerConfirm:{height:42,paddingHorizontal:16,borderRadius:12,backgroundColor:'#18785d',justifyContent:'center'},datePickerConfirmText:{fontSize:13,fontWeight:'700',color:'#fff'},
  dueSection:{marginBottom:6},dueHeader:{flexDirection:'row',alignItems:'center',gap:8,marginBottom:10},dueTitle:{fontSize:14,fontWeight:'800',color:'#173d31'},dueCount:{minWidth:22,height:22,borderRadius:11,backgroundColor:'#fff0d8',color:'#9b6a22',textAlign:'center',textAlignVertical:'center',fontSize:11,fontWeight:'800',overflow:'hidden'},dueCard:{backgroundColor:'#fffaf1',borderWidth:1,borderColor:'#f0dfc0',borderRadius:13,padding:12,marginBottom:8},dueCardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},dueShop:{flex:1,fontSize:13,fontWeight:'700',color:'#315b49'},dueDate:{fontSize:10,fontWeight:'700',color:'#a36d21'},dueNotes:{fontSize:11,color:'#6e7f74',marginTop:6,lineHeight:16},
  locationButton:{minHeight:50,borderWidth:1,borderColor:'#dfe7e1',borderRadius:13,backgroundColor:'#fff',paddingHorizontal:15,flexDirection:'row',alignItems:'center',gap:9},locationButtonIcon:{fontSize:20,color:'#18785d'},locationButtonText:{fontSize:13,fontWeight:'700',color:'#315b49'},locationPrivacy:{marginLeft:'auto',fontSize:10,color:'#9aa69e'},locationPreview:{minHeight:56,borderWidth:1,borderColor:'#b9d8c6',borderRadius:13,backgroundColor:'#eff7f1',paddingHorizontal:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},locationInfo:{flex:1},locationTitle:{fontSize:12,fontWeight:'700',color:'#315b49'},locationCoordinates:{fontSize:11,color:'#6e7f74',marginTop:3},removeLocation:{fontSize:11,fontWeight:'700',color:'#b45442'},
  noteTemplates:{flexDirection:'row',flexWrap:'wrap',gap:8},noteTemplate:{paddingHorizontal:11,paddingVertical:9,borderRadius:11,borderWidth:1,borderColor:'#dfe7e1',backgroundColor:'#fff'},noteTemplateSelected:{backgroundColor:'#e7f2ec',borderColor:'#8ebba3'},noteTemplateText:{fontSize:11,fontWeight:'600',color:'#69786f'},noteTemplateTextSelected:{color:'#18785d'},
  productCard:{padding:13,borderWidth:1,borderColor:'#e7ece8',borderRadius:14,backgroundColor:'#fff',marginBottom:10,gap:9},productHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},productTitle:{fontSize:12,fontWeight:'700',color:'#315b49'},removeProduct:{fontSize:11,fontWeight:'700',color:'#b45442'},quantityRow:{flexDirection:'row',gap:8},quantityInput:{flex:1},unitInput:{flex:2},productOptions:{flexDirection:'row',flexWrap:'wrap',gap:8},productOption:{paddingHorizontal:10,paddingVertical:8,borderRadius:10,borderWidth:1,borderColor:'#dfe7e1',backgroundColor:'#fff'},productOptionSelected:{backgroundColor:'#e7f2ec',borderColor:'#8ebba3'},productOptionText:{fontSize:10,fontWeight:'600',color:'#69786f'},productOptionTextSelected:{color:'#18785d'},addProductButton:{height:44,borderWidth:1,borderColor:'#8ebba3',borderStyle:'dashed',borderRadius:12,alignItems:'center',justifyContent:'center'},addProductText:{fontSize:12,fontWeight:'700',color:'#18785d'}
});
