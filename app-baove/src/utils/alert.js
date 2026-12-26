import { Alert, Platform } from 'react-native';

/**
 * Hiển thị hộp thoại thông báo / xác nhận tương thích cả iOS, Android và Expo Web.
 * Trên react-native-web, Alert.alert mặc định không hiển thị hộp thoại và không gọi callback nút bấm.
 */
export function showAlert(title, message = '', buttons, options) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons, options);
    return;
  }

  const text = [title, message].filter(Boolean).join('\n\n');

  if (!Array.isArray(buttons) || buttons.length === 0) {
    if (typeof globalThis.alert === 'function') globalThis.alert(text);
    return;
  }

  if (buttons.length === 1) {
    if (typeof globalThis.alert === 'function') globalThis.alert(text);
    buttons[0]?.onPress?.();
    return;
  }

  const cancelBtn = buttons.find((b) => b?.style === 'cancel') || buttons[0];
  const confirmBtn =
    buttons.find((b) => b?.style === 'destructive') ||
    buttons.find((b) => b !== cancelBtn) ||
    buttons[buttons.length - 1];

  const accepted = typeof globalThis.confirm === 'function' ? globalThis.confirm(text) : true;
  if (accepted) {
    confirmBtn?.onPress?.();
  } else {
    cancelBtn?.onPress?.();
  }
}
