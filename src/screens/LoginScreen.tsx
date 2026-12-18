import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SupabaseClient } from '@supabase/supabase-js';
import { Database } from '../services/database.types';

type Props = { client: SupabaseClient<Database> };

export default function LoginScreen({ client }: Props) {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password || (mode === 'signUp' && !passwordConfirmation)) return;
    if (mode === 'signUp' && password !== passwordConfirmation) {
      setError('Passwords do not match.');
      setNotice('');
      return;
    }

    setLoading(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'signUp') {
        const { data, error: signUpError } = await client.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
        } else if (!data.session) {
          setNotice('Account created. Check your email to confirm it, then sign in.');
          setMode('signIn');
          setPasswordConfirmation('');
        }
      } else {
        const { error: signInError } = await client.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) setError(signInError.message);
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Authentication failed. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };
  const switchMode = () => {
    setMode(current => current === 'signIn' ? 'signUp' : 'signIn');
    setError('');
    setNotice('');
  };
  const canSubmit = Boolean(email.trim() && password && (mode === 'signIn' || passwordConfirmation));

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="dark-content"/>
    <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.brand}>
        <View style={styles.mark}><Text style={styles.markText}>F</Text></View>
        <View><Text style={styles.brandTitle}>Field Notes</Text><Text style={styles.brandSub}>AGENT ACCOUNT</Text></View>
      </View>
      <View style={styles.form}>
        <Text style={styles.heading}>{mode === 'signIn' ? 'Welcome back' : 'Create your account'}</Text>
        <Text style={styles.intro}>{mode === 'signIn' ? 'Sign in to see your assigned shops and visits.' : 'Register with your email. An administrator must assign shops before you can log visits.'}</Text>
        <Text style={styles.label}>EMAIL</Text>
        <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#9aa69e" autoCapitalize="none" autoComplete="email" keyboardType="email-address" returnKeyType="next"/>
        <Text style={styles.label}>PASSWORD</Text>
        <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Your password" placeholderTextColor="#9aa69e" secureTextEntry autoCapitalize="none" autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'} returnKeyType={mode === 'signUp' ? 'next' : 'done'} onSubmitEditing={mode === 'signIn' ? submit : undefined}/>
        {mode === 'signUp' ? <>
          <Text style={styles.label}>CONFIRM PASSWORD</Text>
          <TextInput style={styles.input} value={passwordConfirmation} onChangeText={setPasswordConfirmation} placeholder="Enter your password again" placeholderTextColor="#9aa69e" secureTextEntry autoCapitalize="none" autoComplete="new-password" returnKeyType="done" onSubmitEditing={submit}/>
        </> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        <Pressable onPress={submit} disabled={loading || !canSubmit} style={[styles.button,(loading||!canSubmit)&&styles.disabled]}>
          {loading ? <ActivityIndicator color="#fff"/> : <Text style={styles.buttonText}>{mode === 'signIn' ? 'Sign in' : 'Create account'}</Text>}
        </Pressable>
        <Pressable onPress={switchMode} disabled={loading} style={styles.modeSwitch}>
          <Text style={styles.help}>{mode === 'signIn' ? 'Need an account? ' : 'Already registered? '}</Text>
          <Text style={[styles.help,styles.modeSwitchLabel]}>{mode === 'signIn' ? 'Sign up' : 'Sign in'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f5f7f4' },
  content: { flex: 1, paddingHorizontal: 26, paddingTop: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  mark: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#18785d', alignItems: 'center', justifyContent: 'center' },
  markText: { color: '#fff', fontSize: 19, fontWeight: '800' },
  brandTitle: { fontSize: 15, fontWeight: '800', color: '#173d31' },
  brandSub: { fontSize: 9, fontWeight: '700', letterSpacing: 1.5, color: '#87958c', marginTop: 2 },
  form: { flex: 1, justifyContent: 'center', paddingBottom: 40 },
  heading: { fontSize: 28, fontWeight: '800', color: '#173d31' },
  intro: { fontSize: 13, lineHeight: 19, color: '#839087', marginTop: 7, marginBottom: 18 },
  label: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, color: '#66766d', marginBottom: 8, marginTop: 16 },
  input: { height: 50, borderWidth: 1, borderColor: '#dfe7e1', borderRadius: 13, backgroundColor: '#fff', paddingHorizontal: 15, fontSize: 14, color: '#203c30' },
  error: { fontSize: 12, color: '#b45442', marginTop: 12 },
  notice: { fontSize: 12, lineHeight: 18, color: '#315b49', marginTop: 12 },
  button: { height: 52, borderRadius: 15, backgroundColor: '#18785d', alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  buttonText: { fontSize: 15, fontWeight: '700', color: '#fff' },
  disabled: { opacity: 0.48 },
  modeSwitch: { flexDirection: 'row', justifyContent: 'center', marginTop: 18 },
  help: { fontSize: 12, textAlign: 'center', color: '#839087' },
  modeSwitchLabel: { fontWeight: '700', color: '#18785d' },
});
