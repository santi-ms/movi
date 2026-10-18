import type { ComponentProps } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { Screen } from '@/components/ui/Screen';

export function FormScreen(props: ComponentProps<typeof Screen>) {
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}><Screen {...props} /></KeyboardAvoidingView>;
}
