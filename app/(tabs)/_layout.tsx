import { Tabs } from 'expo-router';
import { View, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function TabIcon({ focused, icon, label }: { focused: boolean; icon: string; label: string }) {
  return (
    <View className="items-center pt-1">
      <Text style={{ fontSize: 22 }}>{icon}</Text>
      <Text className={`text-xs mt-0.5 ${focused ? 'text-indigo-400' : 'text-slate-500'}`}>
        {label}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: '#0f172a',
          borderTopColor: '#1e293b',
          borderTopWidth: 1,
          height: 72,
          paddingBottom: 0,
        },
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="📚" label="首页" />
          ),
        }}
      />
      <Tabs.Screen
        name="wordlists"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="🗂️" label="词库" />
          ),
        }}
      />
      <Tabs.Screen
        name="progress"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="📈" label="进度" />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ focused }) => (
            <TabIcon focused={focused} icon="⚙️" label="设置" />
          ),
        }}
      />
    </Tabs>
  );
}
