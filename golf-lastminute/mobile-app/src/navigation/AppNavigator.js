import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text } from 'react-native';
import { useAuth } from '../store/auth';
import { Colors, Typography } from '../theme';
import { LoadingScreen } from '../components';

// ── Screens (lazy imported here, defined in screens/) ─────────────────────
import HomeScreen        from '../screens/HomeScreen';
import SearchScreen      from '../screens/SearchScreen';
import BookingsScreen    from '../screens/BookingsScreen';
import ProfileScreen     from '../screens/ProfileScreen';
import OfferDetailScreen from '../screens/OfferDetailScreen';
import BookingConfirmScreen from '../screens/BookingConfirmScreen';
import LoginScreen       from '../screens/auth/LoginScreen';
import RegisterScreen    from '../screens/auth/RegisterScreen';
import BookingSuccessScreen from '../screens/BookingSuccessScreen';

const Stack = createNativeStackNavigator();
const Tab   = createBottomTabNavigator();

const TAB_ICONS = {
  Home:     { active: '⛳', inactive: '⛳' },
  Search:   { active: '🔍', inactive: '🔍' },
  Bookings: { active: '📋', inactive: '📋' },
  Profile:  { active: '👤', inactive: '👤' },
};

function TabIcon({ route, focused }) {
  const icons = TAB_ICONS[route.name];
  return (
    <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.45 }}>
      {focused ? icons.active : icons.inactive}
    </Text>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused }) => <TabIcon route={route} focused={focused} />,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.gray400,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
        tabBarStyle: {
          borderTopColor: Colors.gray100,
          backgroundColor: Colors.white,
          paddingTop: 6,
          height: 82,
        },
      })}
    >
      <Tab.Screen name="Home"     component={HomeScreen}     options={{ title: 'Entdecken' }} />
      <Tab.Screen name="Search"   component={SearchScreen}   options={{ title: 'Suchen' }} />
      <Tab.Screen name="Bookings" component={BookingsScreen} options={{ title: 'Buchungen' }} />
      <Tab.Screen name="Profile"  component={ProfileScreen}  options={{ title: 'Profil' }} />
    </Tab.Navigator>
  );
}

const linking = {
  prefixes: ['golf-lastminute://', 'https://golf-lastminute.app'],
  config: {
    screens: {
      Main: {
        screens: { Home: 'home' },
      },
      OfferDetail: 'offer/:id',
    },
  },
};

export default function AppNavigator() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;

  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator
        screenOptions={{
          headerBackTitleVisible: false,
          headerTintColor: Colors.gray900,
          headerTitleStyle: { fontWeight: '700', fontSize: Typography.lg },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: Colors.bg },
          contentStyle: { backgroundColor: Colors.bg },
        }}
      >
        {user ? (
          // Authenticated stack
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen
              name="OfferDetail"
              component={OfferDetailScreen}
              options={{ title: 'Angebot', presentation: 'card' }}
            />
            <Stack.Screen
              name="BookingConfirm"
              component={BookingConfirmScreen}
              options={{ title: 'Buchung bestätigen', presentation: 'modal' }}
            />
            <Stack.Screen
              name="BookingSuccess"
              component={BookingSuccessScreen}
              options={{ headerShown: false, presentation: 'fullScreenModal' }}
            />
          </>
        ) : (
          // Auth stack
          <>
            <Stack.Screen name="Login"    component={LoginScreen}    options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Registrieren' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
