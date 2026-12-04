import { ThemeBackdrop } from '@/src/components/background/ThemeBackdrop';
import { notify } from '@/src/stores/useNotificationStore';
import { useTheme } from '@/src/ui/theme';
import { GlassButton, GlassOverlay, GlassPlayground, LiquidGlassProvider } from '@luckylca/react-native-liquid-glass';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Renderer diagnostic: use the component catalog's actual playground. */
export default function GlassPlaygroundScreen() {
    const theme = useTheme();
    const insets = useSafeAreaInsets();
    const [dark, setDark] = useState(theme.dark);
    const [imageUri, setImageUri] = useState<string>();
    const [picking, setPicking] = useState(false);
    const pickImage = async () => {
        if (picking) return;
        setPicking(true);
        try {
            const result = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 });
            if (result.didCancel) return;
            if (result.errorCode || !result.assets?.[0]?.uri) throw new Error('Image selection failed');
            setImageUri(result.assets[0].uri);
        } catch {
            notify({ message: '无法读取图片，请重试', tone: 'error' });
        } finally {
            setPicking(false);
        }
    };
    return (
        <LiquidGlassProvider mode={dark ? 'dark' : 'light'} backdrop={imageUri
            ? <Image source={{ uri: imageUri }} resizeMode="cover" fadeDuration={0} style={StyleSheet.absoluteFill} />
            : <ThemeBackdrop />}>
            <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom }}>
                <GlassPlayground />
            </View>
            <GlassOverlay zIndex={120}>
                <GlassButton
                    accessibilityLabel="返回"
                    appearance="surface"
                    size="large"
                    height={56}
                    shape="circle"
                    onPress={() => router.back()}
                    style={{ position: 'absolute', left: 20, top: insets.top + 12 }}
                >
                    <Ionicons name="arrow-back" size={32} color={dark ? '#FFFFFF' : '#000000'} />
                </GlassButton>
                <GlassButton
                    accessibilityLabel={dark ? '切换到浅色主题' : '切换到深色主题'}
                    appearance="surface" size="large" height={56} shape="circle"
                    onPress={() => setDark((current) => !current)}
                    style={{ position: 'absolute', right: 20, top: insets.top + 12 }}
                >
                    <Ionicons name={dark ? 'sunny' : 'moon'} size={32} color={dark ? '#FFFFFF' : '#000000'} />
                </GlassButton>
                <GlassButton
                    appearance="tinted" tintColor="#0088FF" size="large" height={56} width={116}
                    disabled={picking}
                    onPress={() => void pickImage()}
                    style={{ position: 'absolute', alignSelf: 'center', bottom: insets.bottom + 20 }}
                >选择图片</GlassButton>
            </GlassOverlay>
        </LiquidGlassProvider>
    );
}
