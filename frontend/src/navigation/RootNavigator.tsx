import { NotificationCounts } from "../context/NotificationCounts";
import { useAuth } from "../context/AuthContext";
import { AnnouncementDetailScreen } from "../screens/messages/AnnouncementDetailScreen";
import { StaffComposeScreen } from "../screens/profile/StaffScreens";
import { StaffFrontDeskScreen } from "../screens/profile/StaffFrontDeskScreen";
import { StaffReportDetailScreen } from "../screens/profile/NativeDailyReport";
import { HelpSupportScreen } from "../screens/profile/HelpSupportScreen";
import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "../components/design/Motion";
import {
  NavigationContainer,
  DefaultTheme,
  NavigatorScreenParams,
  createNavigationContainerRef,
} from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { MainTabNavigator, MainTabParamList } from "./MainTabNavigator";
import { SplashScreen } from "../screens/auth/SplashScreen";
import { OnboardingScreen } from "../screens/auth/OnboardingScreen";
import { LoginScreen, RegisterScreen } from "../screens/auth/LoginScreen";
import { ForgotPasswordScreen } from "../screens/auth/ForgotPasswordScreen";
import { OTPScreen } from "../screens/auth/OTPScreen";
import { ChildProfileWizardScreen } from "../screens/auth/ChildProfileWizardScreen";

import { FullDailyReportScreen } from "../screens/reports/FullDailyReportScreen";
import { ChildProfileScreen } from "../screens/profile/ChildProfileScreen";
import { ParentProfileScreen } from "../screens/profile/ParentProfileScreen";
import { AuthorizedGuardiansScreen } from "../screens/profile/AuthorizedGuardiansScreen";
import { GuardianDetailsScreen } from "../screens/profile/GuardianDetailsScreen";
import { PickupVerificationScreen } from "../screens/profile/PickupVerificationScreen";
import { CaregiverChatScreen } from "../screens/messages/CaregiverChatScreen";
import { AIGuideScreen } from "../screens/ai/AIGuideScreen";
import { DaycareStoreScreen } from "../screens/store/DaycareStoreScreen";
import { ShoppingCartScreen } from "../screens/store/ShoppingCartScreen";
import { CheckoutScreen } from "../screens/store/CheckoutScreen";
import { OrderConfirmationScreen } from "../screens/store/OrderConfirmationScreen";
import { EventDetailScreen } from "../screens/calendar/EventDetailScreen";
import { CalendarScreen } from "../screens/calendar/CalendarScreen";
import {
  OrdersScreen,
  NotificationsScreen,
  SecurityScreen,
} from "../screens/profile/AccountScreens";
import { HealthNoticesScreen } from "../screens/health/HealthNoticesScreen";
import { AttendanceHistoryScreen } from "../screens/attendance/AttendanceHistoryScreen";
import { PaymentVerificationScreen } from "../screens/store/PaymentVerificationScreen";
import { ReportsHistoryScreen } from "../screens/reports/ReportsHistoryScreen";
import { ParentBillsScreen } from "../screens/finances/ParentBillsScreen";
import { subscribeNotificationResponses, syncBillingNotifications } from '../notifications/notificationService';
import { subscribeRealtime } from '../services/realtime';

export type RootStackParamList = {
  HelpSupport: undefined;
  AnnouncementDetail: { announcementId: number };
  StaffCompose: {kind: "report" | "health"; childId?: number};
  StaffFrontDesk: undefined;
  StaffReportDetail: {reportId:number};
  Splash: { stay?: boolean } | undefined;
  Onboarding: undefined;
  Login: { mode?: "signin" | "register" } | undefined;
  Register: undefined;
  ForgotPassword: undefined;
  OTP: { email?: string } | undefined;
  ChildProfileWizard: {childId?:number} | undefined;
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;

  FullDailyReport: { reportId?: number; childId?: number } | undefined;
  ReportsHistory: { childId?: number } | undefined;
  ChildProfile: { childId?: number } | undefined;
  ParentProfile: undefined;
  AuthorizedGuardians: undefined;
  GuardianDetails: { guardianId: number; guardian?: any };
  PickupVerification: { guardianKey?: string } | undefined;
  CaregiverChat: { threadId?: number; recipientId?: number; name?: string } | undefined;
  AIGuide: { initialPrompt?: string } | undefined;
  DaycareStore: undefined;
  ShoppingCart: undefined;
  Checkout: undefined;
  PaymentVerification: { orderId?: number; orderRef?: string; totalAmount?: number; initialError?: string; initialProvider?: 'cbe' | 'abyssinia' | 'telebirr' } | undefined;
  OrderConfirmation: { orderRef?: string; totalAmount?: number; paymentVerified?: boolean } | undefined;
  EventDetail: { eventId?: number } | undefined;
  Orders: undefined;
  Notifications: undefined;
  Security: undefined;
  CalendarPage: undefined;
  HealthNotices: { childId?: number } | undefined;
  AttendanceHistory: { childId?: number } | undefined;
  ChildCareFees: undefined;
};
const Stack = createStackNavigator<RootStackParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();
export function RootNavigator() {
  const reduceMotion = useReducedMotion();
  const {user,token}=useAuth();
  const pendingNotification=useRef<Record<string,unknown>|null>(null);
  const routeNotification=(data:Record<string,unknown>)=>{
    if(!navigationRef.isReady()){pendingNotification.current=data;return;}
    const id=Number(data.eventId);const childId=Number(data.childId);
    const validChild=Number.isSafeInteger(childId)&&childId>0?childId:undefined;
    if(data.type==='announcement' && Number.isSafeInteger(id) && id>0) navigationRef.navigate('AnnouncementDetail',{announcementId:id});
    else if(data.type==='pickup_request' && user?.role==='parent') navigationRef.navigate('Notifications');
    else if(data.type==='alert') navigationRef.navigate('Notifications');
    else if(data.type==='event' && Number.isSafeInteger(id) && id>0) navigationRef.navigate('EventDetail',{eventId:id});
    else if(data.type==='event') navigationRef.navigate('CalendarPage');
    else if(data.type==='report' && user?.role==='parent' && Number.isSafeInteger(id) && id>0) navigationRef.navigate('FullDailyReport',{reportId:id,childId:validChild});
    else if(data.type==='report' && user?.role==='parent') navigationRef.navigate('MainTabs',{screen:'Reports'});
    else if((data.type==='health'||data.type==='health_record') && user?.role==='parent') navigationRef.navigate('HealthNotices',{childId:validChild});
    else if((data.type==='checkin'||data.type==='pickup'||data.type==='absent') && user?.role==='parent') navigationRef.navigate('AttendanceHistory',{childId:validChild});
    else if((data.type==='billing'||data.type==='invoice'||data.type==='payment_due'||data.type==='payment_requested'||data.type==='care_receipt') && user?.role==='parent') navigationRef.navigate('ChildCareFees');
    else if(data.type==='order' && user?.role==='parent') navigationRef.navigate('Orders');
    else if(data.type==='message') navigationRef.navigate('MainTabs',{screen:'Messages',params:{tab:'Messages'}});
  };
  const notificationHandler=useRef(routeNotification);notificationHandler.current=routeNotification;
  useEffect(()=>{
    pendingNotification.current=null;
    if(!token||!user?.id)return;
    const unsubNotif = subscribeNotificationResponses(data=>notificationHandler.current(data));
    if (user.role === 'parent' && user.daycare_id) {
      void syncBillingNotifications(user.id, user.daycare_id);
      const unsubRealtime = subscribeRealtime(token, (event) => {
        if (event.type === 'resource.changed' && (event.resource === 'billing' || event.resource === 'finances')) {
          void syncBillingNotifications(user.id, user.daycare_id!);
        }
      }, user.id);
      return () => { unsubNotif(); unsubRealtime(); };
    }
    return unsubNotif;
  },[token,user?.id,user?.daycare_id,user?.role]);
  const parent=user?.role === "parent";
  const staff=user?.role === "admin" || user?.role === "caregiver";
  return (
    <NotificationCounts>
    <NavigationContainer
      ref={navigationRef}
      onReady={()=>{if(pendingNotification.current){const data=pendingNotification.current;pendingNotification.current=null;notificationHandler.current(data);}}}
      theme={{
        ...DefaultTheme,
        colors: {
          ...DefaultTheme.colors,
          background: "#FFFBED",
          card: "#FFFBED",
          primary: "#061224",
        },
      }}
    >
      <Stack.Navigator
        initialRouteName="Splash"
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? "none" : "fade",
          cardStyle: {
            backgroundColor: "#FFFBED",
            flex: 1,
            overflow: "hidden",
          },
        }}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />

        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="OTP" component={OTPScreen} />
        {(parent || staff) && <Stack.Group>
          <Stack.Screen name="HelpSupport" component={HelpSupportScreen}/>
          <Stack.Screen name="MainTabs" component={MainTabNavigator}/>
          <Stack.Screen name="CaregiverChat" component={CaregiverChatScreen}/>
          <Stack.Screen name="AnnouncementDetail" component={AnnouncementDetailScreen}/>
          <Stack.Screen name="Notifications" component={NotificationsScreen}/>
          <Stack.Screen name="Security" component={SecurityScreen}/>
          <Stack.Screen name="CalendarPage" component={CalendarScreen}/>
          <Stack.Screen name="EventDetail" component={EventDetailScreen}/>
        </Stack.Group>}
        {staff && <Stack.Screen name="StaffCompose" component={StaffComposeScreen}/>}
        {staff && <Stack.Screen name="StaffFrontDesk" component={StaffFrontDeskScreen}/>}
        {staff && <Stack.Screen name="StaffReportDetail" component={StaffReportDetailScreen}/>}
        {parent && <Stack.Group>
          <Stack.Screen name="ChildProfileWizard" component={ChildProfileWizardScreen}/>
          <Stack.Screen name="FullDailyReport" component={FullDailyReportScreen}/>
          <Stack.Screen name="ReportsHistory" component={ReportsHistoryScreen}/>
          <Stack.Screen name="ChildProfile" component={ChildProfileScreen}/>
          <Stack.Screen name="ParentProfile" component={ParentProfileScreen}/>
          <Stack.Screen name="AuthorizedGuardians" component={AuthorizedGuardiansScreen}/>
          <Stack.Screen name="GuardianDetails" component={GuardianDetailsScreen}/>
          <Stack.Screen name="PickupVerification" component={PickupVerificationScreen}/>
          <Stack.Screen name="AIGuide" component={AIGuideScreen}/>
          <Stack.Screen name="DaycareStore" component={DaycareStoreScreen}/>
          <Stack.Screen name="ShoppingCart" component={ShoppingCartScreen}/>
          <Stack.Screen name="Checkout" component={CheckoutScreen}/>
          <Stack.Screen name="PaymentVerification" component={PaymentVerificationScreen}/>
          <Stack.Screen name="OrderConfirmation" component={OrderConfirmationScreen}/>
          <Stack.Screen name="Orders" component={OrdersScreen}/>
          <Stack.Screen name="HealthNotices" component={HealthNoticesScreen}/>
          <Stack.Screen name="AttendanceHistory" component={AttendanceHistoryScreen}/>
          <Stack.Screen name="ChildCareFees" component={ParentBillsScreen}/>
        </Stack.Group>}

      </Stack.Navigator>
    </NavigationContainer>
    </NotificationCounts>
  );
}
