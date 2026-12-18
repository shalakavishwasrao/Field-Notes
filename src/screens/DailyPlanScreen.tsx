import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { DailyPlan, Shop } from '../types';

type Props = {
  plan: DailyPlan;
  shops: Shop[];
  onBack: () => void;
  onSave: (plan: DailyPlan) => Promise<void>;
};

export default function DailyPlanScreen({ plan, shops, onBack, onSave }: Props) {
  const [target, setTarget] = useState(String(plan.target));
  const [selectedShopIds, setSelectedShopIds] = useState(plan.stops.map(stop => stop.shopId));
  const [search, setSearch] = useState('');
  const planDate = useMemo(() => {
    const [year, month, day] = plan.dateKey.split('-').map(Number);
    return new Date(year, month - 1, day);
  }, [plan.dateKey]);
  useEffect(() => {
    setTarget(String(plan.target));
    setSelectedShopIds(plan.stops.map(stop => stop.shopId));
    setSearch('');
  }, [plan.dateKey]);
  const visibleShops = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return shops.filter(shop => !query || `${shop.name} ${shop.address}`.toLocaleLowerCase().includes(query));
  }, [search, shops]);

  const toggleShop = (shopId: string) => {
    setSelectedShopIds(current => current.includes(shopId)
      ? current.filter(id => id !== shopId)
      : [...current, shopId]);
  };

  const save = async () => {
    const goal = Number(target);
    if (!Number.isInteger(goal) || goal <= 0) {
      Alert.alert('Check daily target', 'Enter a whole number greater than zero.');
      return;
    }

    const stops = selectedShopIds.flatMap(shopId => {
      const shop = shops.find(item => item.id === shopId);
      return shop ? [{
        shopId: shop.id,
        shopName: shop.name,
        completed: plan.stops.find(stop => stop.shopId === shop.id)?.completed || false,
      }] : [];
    });

    try {
      await onSave({ dateKey: plan.dateKey, target: goal, stops });
    } catch {
      Alert.alert('Could not save daily plan', 'Please try again.');
    }
  };

  return <View style={styles.safe}>
    <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.back} onPress={onBack}><Text style={styles.backText}>‹  Today's visits</Text></Pressable>
      <Text style={styles.eyebrow}>PLAN YOUR DAY</Text>
      <Text style={styles.heading}>Daily route</Text>
      <Text style={styles.dateText}>{planDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
        <Text style={styles.label}>DAILY VISIT TARGET</Text>
        <TextInput style={styles.targetInput} value={target} onChangeText={setTarget} keyboardType="number-pad" placeholder="e.g. 5" placeholderTextColor="#9aa69e" />
        <Text style={styles.hint}>How many visits would you like to complete today?</Text>
        <Text style={styles.label}>PLANNED SHOPS <Text style={styles.optional}>OPTIONAL</Text></Text>
        <TextInput style={styles.search} value={search} onChangeText={setSearch} placeholder="Search your shop directory" placeholderTextColor="#9aa69e" />
        {shops.length === 0
          ? <Text style={styles.empty}>Add shops to your directory before planning a route.</Text>
          : visibleShops.length === 0
            ? <Text style={styles.empty}>No shops match this search.</Text>
            : visibleShops.map(shop => {
              const selected = selectedShopIds.includes(shop.id);
              return <Pressable key={shop.id} onPress={() => toggleShop(shop.id)} style={[styles.shopRow, selected && styles.shopSelected]} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
                <View style={[styles.checkbox, selected && styles.checkboxSelected]}><Text style={styles.checkmark}>{selected ? '✓' : ''}</Text></View>
                <View style={styles.shopInfo}><Text style={styles.shopName}>{shop.name}</Text>{shop.address ? <Text style={styles.shopAddress}>{shop.address}</Text> : null}</View>
              </Pressable>;
            })}
      </ScrollView>
      <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>Save today's plan</Text><Text style={styles.saveArrow}>→</Text></Pressable>
    </KeyboardAvoidingView>
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f7f4' },
  content: { flex: 1, paddingHorizontal: 22, paddingTop: 22 },
  back: { marginBottom: 22, alignSelf: 'flex-start' },
  backText: { fontSize: 14, fontWeight: '700', color: '#47735f' },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.8, color: '#718279', marginBottom: 7 },
  heading: { fontSize: 28, fontWeight: '800', letterSpacing: -0.8, color: '#173d31' },
  dateText: { fontSize: 13, color: '#839087', marginTop: 5 },
  form: { paddingTop: 18, paddingBottom: 20 },
  label: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: '#66766d', marginBottom: 9, marginTop: 18 },
  optional: { fontSize: 9, color: '#a2ada5', letterSpacing: 1 },
  targetInput: { height: 50, borderWidth: 1, borderColor: '#dfe7e1', borderRadius: 13, backgroundColor: '#fff', paddingHorizontal: 15, fontSize: 14, color: '#203c30' },
  hint: { fontSize: 11, color: '#839087', marginTop: 7 },
  search: { height: 46, borderWidth: 1, borderColor: '#dfe7e1', borderRadius: 13, backgroundColor: '#fff', paddingHorizontal: 14, fontSize: 14, color: '#203c30', marginBottom: 10 },
  shopRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13, borderRadius: 13, borderWidth: 1, borderColor: '#e7ece8', backgroundColor: '#fff', marginBottom: 8 },
  shopSelected: { borderColor: '#8ebba3', backgroundColor: '#e7f2ec' },
  checkbox: { width: 22, height: 22, borderWidth: 1, borderColor: '#cdd9d0', borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  checkboxSelected: { backgroundColor: '#18785d', borderColor: '#18785d' },
  checkmark: { color: '#fff', fontSize: 14, fontWeight: '800' },
  shopInfo: { flex: 1 },
  shopName: { fontSize: 13, fontWeight: '700', color: '#315b49' },
  shopAddress: { fontSize: 11, color: '#839087', marginTop: 3 },
  empty: { fontSize: 12, color: '#839087', paddingVertical: 12 },
  saveButton: { height: 52, backgroundColor: '#18785d', borderRadius: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 13, gap: 10 },
  saveText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  saveArrow: { fontSize: 18, color: '#fff' },
});
