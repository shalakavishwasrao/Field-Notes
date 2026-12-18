import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DailyPlan, Visit } from '../types';
import { getDailyProgress, hasVisitForPlannedShop, isPlannedShopComplete } from '../utils/dailyRoute';

type Props = {
  plan: DailyPlan;
  visits: Visit[];
  onEdit: () => void;
  onToggleStop: (shopId: string) => void;
};

export function DailyRouteSummary({ plan, visits, onEdit, onToggleStop }: Props) {
  const progress = getDailyProgress(visits, plan);
  const percentage = Math.min(100, Math.round((progress / plan.target) * 100));

  return <View style={styles.card}>
    <View style={styles.header}>
      <View><Text style={styles.title}>Daily goal</Text><Text style={styles.progressText}>{progress} of {plan.target} visits</Text></View>
      <Pressable onPress={onEdit} style={styles.editButton}><Text style={styles.editText}>{plan.stops.length ? 'Edit route' : 'Plan route'}</Text></Pressable>
    </View>
    <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${percentage}%` }]}/></View>
    <View style={styles.routeHeader}><Text style={styles.routeTitle}>Today's route</Text><Text style={styles.stopCount}>{plan.stops.length} {plan.stops.length === 1 ? 'shop' : 'shops'}</Text></View>
    {plan.stops.length === 0
      ? <Text style={styles.empty}>Plan shops from your directory to build today's route.</Text>
      : plan.stops.map(stop => {
        const complete = isPlannedShopComplete(stop, visits);
        const hasVisit = hasVisitForPlannedShop(stop, visits);
        return <View key={stop.shopId} style={styles.stopRow}>
          <Pressable onPress={() => onToggleStop(stop.shopId)} disabled={hasVisit} style={[styles.checkbox, complete && styles.checkboxComplete]} accessibilityRole="checkbox" accessibilityState={{ checked: complete }}>
            <Text style={styles.checkmark}>{complete ? '✓' : ''}</Text>
          </Pressable>
          <Text style={[styles.shopName, complete && styles.shopComplete]} numberOfLines={1}>{stop.shopName}</Text>
          <Text style={styles.status}>{hasVisit ? 'Visited' : complete ? 'Complete' : 'Planned'}</Text>
        </View>;
      })}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e7ece8', borderRadius: 16, padding: 15, marginBottom: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '800', color: '#173d31' },
  progressText: { fontSize: 12, color: '#718279', marginTop: 3 },
  editButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#e7f2ec' },
  editText: { fontSize: 11, fontWeight: '700', color: '#18785d' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: '#edf1ee', marginTop: 12, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4, backgroundColor: '#36a878' },
  routeHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, marginBottom: 5 },
  routeTitle: { fontSize: 11, fontWeight: '800', color: '#315b49' },
  stopCount: { fontSize: 10, color: '#839087' },
  empty: { fontSize: 11, color: '#839087', marginTop: 5 },
  stopRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f0f3f0' },
  checkbox: { width: 20, height: 20, borderWidth: 1, borderColor: '#cdd9d0', borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  checkboxComplete: { backgroundColor: '#18785d', borderColor: '#18785d' },
  checkmark: { color: '#fff', fontSize: 12, fontWeight: '800' },
  shopName: { flex: 1, fontSize: 12, fontWeight: '600', color: '#315b49' },
  shopComplete: { color: '#839087' },
  status: { fontSize: 10, color: '#839087' },
});
