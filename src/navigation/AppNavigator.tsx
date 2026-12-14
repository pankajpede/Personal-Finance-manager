import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';

import SplashScreen from '../screens/splash/SplashScreen';
import AuthLandingScreen from '../screens/auth/AuthLandingScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import ForgotPasswordScreen from '../screens/auth/ForgotPasswordScreen';
import ClientTabNavigator from '../screens/client-user/navigation/ClientTabNavigator';
import NotificationsScreen from '../screens/client-user/screens/NotificationsScreen';
import TransactionFormScreen from '../features/transactions/TransactionFormScreen';
import TransactionDetailScreen from '../features/transactions/TransactionDetailScreen';
import AccountFormScreen from '../features/accounts/AccountFormScreen';
import AccountDetailScreen from '../features/accounts/AccountDetailScreen';
import CategoriesScreen from '../features/categories/CategoriesScreen';
import BudgetsScreen from '../features/budgets/BudgetsScreen';
import BillsScreen from '../features/bills/BillsScreen';
import SavingsGoalsScreen from '../features/savings/SavingsGoalsScreen';
import LoansScreen from '../features/loans/LoansScreen';
import LoanDetailScreen from '../features/loans/LoanDetailScreen';
import InvestmentsScreen from '../features/investments/InvestmentsScreen';
import SmsSettingsScreen from '../features/sms-import/SmsSettingsScreen';
import SmsReviewScreen from '../features/sms-import/SmsReviewScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        id="RootStack"
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: 'slide_from_right',
          animationDuration: 220,
        }}>
        <Stack.Screen
          name="Splash"
          component={SplashScreen}
          options={{ animation: 'fade' }}
        />
        <Stack.Screen
          name="AuthLanding"
          component={AuthLandingScreen}
          options={{ animation: 'fade' }}
        />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen
          name="ClientTabs"
          component={ClientTabNavigator}
          options={{ animation: 'fade' }}
        />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen
          name="TransactionForm"
          component={TransactionFormScreen}
          options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
        />
        <Stack.Screen name="TransactionDetail" component={TransactionDetailScreen} />
        <Stack.Screen
          name="AccountForm"
          component={AccountFormScreen}
          options={{ animation: 'slide_from_bottom', presentation: 'modal' }}
        />
        <Stack.Screen name="AccountDetail" component={AccountDetailScreen} />
        <Stack.Screen name="Categories" component={CategoriesScreen} />
        <Stack.Screen name="Budgets" component={BudgetsScreen} />
        <Stack.Screen name="Bills" component={BillsScreen} />
        <Stack.Screen name="SavingsGoals" component={SavingsGoalsScreen} />
        <Stack.Screen name="Loans" component={LoansScreen} />
        <Stack.Screen name="LoanDetail" component={LoanDetailScreen} />
        <Stack.Screen name="Investments" component={InvestmentsScreen} />
        <Stack.Screen name="SmsSettings" component={SmsSettingsScreen} />
        <Stack.Screen name="SmsReview" component={SmsReviewScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
