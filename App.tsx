import './global.css';

import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from 'react-native-reanimated';
import { useEffect } from 'react';

export default function App() {
  const scale = useSharedValue(0.8);

  useEffect(() => {
    scale.value = withSpring(1, { damping: 10, stiffness: 100 });
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <GestureHandlerRootView className="flex-1">
      <View className="flex-1 items-center justify-center bg-slate-900">
        <Animated.View style={animatedStyle} className="items-center gap-4">
          <Text className="text-4xl font-bold text-white tracking-widest">
            WordFlow
          </Text>
          <Text className="text-base text-slate-400">
            NativeWind ✓  Reanimated ✓  Gesture Handler ✓
          </Text>
        </Animated.View>
        <StatusBar style="light" />
      </View>
    </GestureHandlerRootView>
  );
}
