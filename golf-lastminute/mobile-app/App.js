import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider } from './src/store/auth';
import AppNavigator from './src/navigation/AppNavigator';
import { usePushNotifications } from './src/hooks/useNotifications';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30000, refetchOnWindowFocus: false } },
});

function AppInner() {
  usePushNotifications(); // registers push token on mount
  return <AppNavigator />;
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AppInner />
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
