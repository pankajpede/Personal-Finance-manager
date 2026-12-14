import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Activity, User, Wallet } from 'lucide-react-native';
import { Dimensions, View } from 'react-native';

import ClientDashboard from '../client-dashboard/ClientDashboard';
import ActivityScreen from '../screens/ActivityScreen';
import AccountsScreen from '../screens/AccountsScreen';
import InsightsScreen from '../screens/InsightsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { QuickAddFab } from '../../../components/common/QuickAddFab';
import { useThemeColors } from '../../../theme/colors';

const Tab = createBottomTabNavigator();
const { width } = Dimensions.get('window');

const TabIcon = ({ focused, icon }: { focused: boolean; icon: React.ReactNode }) => {
  if (focused) {
    return (
      <View
        className="bg-[#0A66C2] w-12 h-12 rounded-full items-center justify-center shadow-lg shadow-blue-900/30"
        style={{ transform: [{ translateY: -2 }] }}>
        {icon}
      </View>
    );
  }
  return <>{icon}</>;
};

const ClientTabNavigator = () => {
  const colors = useThemeColors();

  return (
    <View className="flex-1">
      <Tab.Navigator
        initialRouteName="Home"
        screenOptions={{
          headerShown: false,
          tabBarShowLabel: false,
          tabBarStyle: {
            position: 'absolute',
            bottom: 25,
            left: 20,
            right: 20,
            elevation: 5,
            backgroundColor: colors.surface,
            borderRadius: 40,
            height: 70,
            width: width - 40,
            marginHorizontal: 20,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.15,
            shadowRadius: 10,
            borderTopWidth: 0,
            alignItems: 'center',
            justifyContent: 'center',
          },
          tabBarItemStyle: {
            height: 70,
            paddingTop: 15,
            paddingLeft: 10,
          },
        }}>
        <Tab.Screen
          name="Home"
          component={ClientDashboard}
          options={{
            tabBarLabel: 'Home',
            tabBarIcon: ({ focused }) => (
              <TabIcon
                focused={focused}
                icon={
                  <Ionicons
                    name="home-outline"
                    size={24}
                    color={focused ? 'white' : colors.textMuted}
                  />
                }
              />
            ),
          }}
        />

        <Tab.Screen
          name="Activity"
          component={ActivityScreen}
          options={{
            tabBarLabel: 'Activity',
            tabBarIcon: ({ focused }) => (
              <TabIcon
                focused={focused}
                icon={<Activity size={24} color={focused ? 'white' : colors.textMuted} />}
              />
            ),
          }}
        />

        <Tab.Screen
          name="Accounts"
          component={AccountsScreen}
          options={{
            tabBarLabel: 'Accounts',
            tabBarIcon: ({ focused }) => (
              <TabIcon
                focused={focused}
                icon={<Wallet size={24} color={focused ? 'white' : colors.textMuted} />}
              />
            ),
          }}
        />

        <Tab.Screen
          name="Insights"
          component={InsightsScreen}
          options={{
            tabBarLabel: 'Insights',
            tabBarIcon: ({ focused }) => (
              <TabIcon
                focused={focused}
                icon={
                  <Ionicons
                    name="pie-chart-outline"
                    size={24}
                    color={focused ? 'white' : colors.textMuted}
                  />
                }
              />
            ),
          }}
        />

        <Tab.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            tabBarLabel: 'Profile',
            tabBarIcon: ({ focused }) => (
              <TabIcon
                focused={focused}
                icon={<User size={24} color={focused ? 'white' : colors.textMuted} />}
              />
            ),
          }}
        />
      </Tab.Navigator>

      <QuickAddFab />
    </View>
  );
};

export default ClientTabNavigator;
