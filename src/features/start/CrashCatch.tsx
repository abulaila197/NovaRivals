import * as SplashScreen from 'expo-splash-screen';
import { Component, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/AppText';

/**
 * Shown instead of a black screen when the app hits an error (2026-12-03: build 2 closed on a black screen at start
 * with no way to see why). It shows the error text so a screenshot tells us the cause; "Try again" redraws the app.
 * Plain system fonts and colours only, so it still works if the app's own fonts or pictures are what failed.
 */
type Props = { children: ReactNode };
type State = { error: Error | null };

let show: ((e: Error) => void) | null = null;

// Errors outside drawing (a timer, a button) normally close the app at once in a store build; show them here instead.
const EU = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
if (EU && !__DEV__) {
  const before = EU.getGlobalHandler();
  EU.setGlobalHandler((e, fatal) => {
    if (fatal && show) show(e instanceof Error ? e : new Error(String(e)));
    else before(e, fatal);
  });
}

export class CrashCatch extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidMount() {
    show = (error) => this.setState({ error });
    if (this.state.error) SplashScreen.hideAsync().catch(() => {});
  }
  componentDidUpdate() {
    // the phone's own black splash may still be up if the error came first
    if (this.state.error) SplashScreen.hideAsync().catch(() => {});
  }
  componentWillUnmount() {
    show = null;
  }
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: '#F3E5CC', paddingHorizontal: 22, paddingTop: 80, paddingBottom: 40 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: '#3A1E10' }}>Something went wrong</Text>
        <Text style={{ fontSize: 15, color: '#6B4A36', marginTop: 8 }}>حصلت مشكلة. ابعتلنا صورة من الشاشة دي.</Text>
        <ScrollView style={{ flexGrow: 0, maxHeight: 320, marginTop: 16, borderRadius: 12, backgroundColor: '#FFF8EC' }} contentContainerStyle={{ padding: 12 }}>
          <Text selectable style={{ fontSize: 12, color: '#3A1E10' }}>{`${error.name}: ${error.message}\n\n${error.stack ?? ''}`.slice(0, 3000)}</Text>
        </ScrollView>
        <Pressable onPress={() => this.setState({ error: null })} style={{ marginTop: 18, alignSelf: 'flex-start', backgroundColor: '#6BBF59', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 18 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: '#FFFFFF' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}
