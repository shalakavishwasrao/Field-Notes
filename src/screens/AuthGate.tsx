import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Session, SupabaseClient } from '@supabase/supabase-js';
import HomeScreen from './HomeScreen';
import LoginScreen from './LoginScreen';
import { Database } from '../services/database.types';
import { supabase } from '../services/supabaseClient';

function ConfigurationMessage() {
  return <SafeAreaView style={styles.safe}><View style={styles.message}>
    <Text style={styles.title}>Supabase setup required</Text>
    <Text style={styles.body}>Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in your local .env file, then restart Expo.</Text>
  </View></SafeAreaView>;
}

function SessionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <SafeAreaView style={styles.safe}><View style={styles.message}>
    <Text style={styles.title}>Could not restore your session</Text>
    <Text style={styles.body}>{message}</Text>
    <Pressable onPress={onRetry} style={styles.button}><Text style={styles.buttonText}>Try again</Text></Pressable>
  </View></SafeAreaView>;
}

export default function AuthGate() {
  const client: SupabaseClient<Database> | null = supabase;
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const restoreSession = async (activeClient: SupabaseClient<Database>) => {
    setLoading(true);
    setError('');
    try {
      const { data, error: sessionError } = await activeClient.auth.getSession();
      if (sessionError) throw sessionError;
      setSession(data.session);
    } catch (sessionError) {
      setError(sessionError instanceof Error ? sessionError.message : 'Could not restore your session.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!client) {
      setLoading(false);
      return;
    }
    let active = true;
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        setError('');
      }
    });
    void restoreSession(client);
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [client]);

  if (!client) return <ConfigurationMessage/>;
  if (loading) return <SafeAreaView style={styles.safe}><View style={styles.loading}><ActivityIndicator color="#18785d"/><Text style={styles.body}>Restoring your account…</Text></View></SafeAreaView>;
  if (error) return <SessionError message={error} onRetry={() => void restoreSession(client)}/>;
  if (!session) return <LoginScreen client={client}/>;

  const signOut = async () => {
    const { error: signOutError } = await client.auth.signOut({ scope: 'local' });
    if (signOutError) throw signOutError;
  };
  return <HomeScreen key={session.user.id} userId={session.user.id} email={session.user.email || ''} onSignOut={signOut}/>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f7f4' },
  message: { flex: 1, padding: 28, alignItems: 'center', justifyContent: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '800', color: '#173d31', textAlign: 'center' },
  body: { fontSize: 13, lineHeight: 19, color: '#839087', textAlign: 'center', marginTop: 9 },
  button: { height: 44, paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#18785d', alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
});
