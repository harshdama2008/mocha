import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';

export default function HomeScreen() {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.content}>
        <ThemedText type="title">Mocha</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centerText}>
          Scan the items you take, then leave. You have 10 minutes to fix any mistakes before you
          are charged.
        </ThemedText>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/scan')}>
          <ThemedView type="backgroundSelected" style={styles.button}>
            <ThemedText type="smallBold">Start scanning</ThemedText>
          </ThemedView>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset,
  },
  centerText: {
    textAlign: 'center',
  },
  button: {
    borderRadius: Spacing.five,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
  },
});
