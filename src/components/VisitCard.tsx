import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Visit, VisitStatus } from '../types';
import { formatProductInterest } from '../utils/visitProducts';

const statusColors: Record<VisitStatus, { bg: string; text: string; dot: string }> = {
  Pending: { bg: '#fff4e4', text: '#9b6a22', dot: '#d69439' },
  Syncing: { bg: '#eaf0ff', text: '#526bb0', dot: '#7189d0' },
  Synced: { bg: '#e7f3ec', text: '#277250', dot: '#38a777' },
  Failed: { bg: '#fff0ed', text: '#b45442', dot: '#d56c59' },
};
const outcomeColor: Record<string,string> = { Interested:'#dff1e8', 'Follow-up':'#fff0d8', 'Not Interested':'#f0eaf7', Closed:'#e7edf0' };
export function VisitCard({ visit, showDate = false }: { visit: Visit; showDate?: boolean }) {
  const color = statusColors[visit.status];
  const time = showDate
    ? new Date(visit.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
    : new Date(visit.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return <View style={styles.card}>
    <View style={styles.top}><View style={styles.shopWrap}><Text style={styles.shop} numberOfLines={1}>{visit.shopName}</Text><View style={[styles.outcome,{backgroundColor:outcomeColor[visit.outcome]}]}><Text style={styles.outcomeText}>{visit.outcome}</Text></View></View><View style={[styles.badge,{backgroundColor:color.bg}]}><View style={[styles.dot,{backgroundColor:color.dot}]}/><Text style={[styles.badgeText,{color:color.text}]}>{visit.status}</Text></View></View>
    <View style={styles.bottom}><Text style={styles.time}>{time}</Text>{visit.location?<Text style={styles.location}>GPS · {visit.location.latitude.toFixed(5)}, {visit.location.longitude.toFixed(5)} · {new Date(visit.location.capturedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}</Text>:null}{visit.products?.length?<View style={styles.productDetails}><Text style={styles.productLabel}>PRODUCTS</Text>{visit.products.map((product,index)=><Text key={`${product.productName}-${index}`} style={styles.productText}>{formatProductInterest(product)}</Text>)}</View>:null}{visit.notes?<Text style={styles.notes}>{visit.notes}</Text>:null}{visit.status==='Failed'&&<><Text style={styles.retry}>Retry {visit.retryCount} {visit.retryCount===1?'attempt':'attempts'} · Tap Sync now to retry</Text>{visit.lastError?<Text style={styles.retryError}>{visit.lastError}</Text>:null}</>}</View>
  </View>;
}
const styles=StyleSheet.create({card:{backgroundColor:'#fff',borderWidth:1,borderColor:'#e7ece8',borderRadius:16,padding:15,marginBottom:10},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:8},shopWrap:{flex:1,gap:8},shop:{fontSize:16,fontWeight:'700',color:'#203d31'},outcome:{alignSelf:'flex-start',paddingHorizontal:9,paddingVertical:4,borderRadius:7},outcomeText:{fontSize:10,fontWeight:'700',color:'#4f685a'},badge:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:8},dot:{width:6,height:6,borderRadius:3},badgeText:{fontSize:10,fontWeight:'700'},bottom:{marginTop:12,paddingTop:10,borderTopWidth:1,borderTopColor:'#f0f3f0'},time:{fontSize:11,fontWeight:'600',color:'#75847b'},location:{fontSize:11,color:'#47735f',marginTop:6},productDetails:{marginTop:8},productLabel:{fontSize:9,fontWeight:'800',letterSpacing:1,color:'#839087',marginBottom:4},productText:{fontSize:11,color:'#47735f',lineHeight:16,marginTop:2},notes:{fontSize:12,color:'#6e7f74',marginTop:6,lineHeight:17},retry:{fontSize:10,color:'#b45442',marginTop:6},retryError:{fontSize:10,color:'#b45442',marginTop:3}});
