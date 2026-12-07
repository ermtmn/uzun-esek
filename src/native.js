/*
 * Uzun Eşek - telefona özel özellikler (Capacitor)
 *  - Titreşim: oyundaki navigator.vibrate çağrıları gerçek dokunsal geri bildirime (Haptics) çevrilir.
 *    iPhone'un WebView'ı navigator.vibrate desteklemediği için bu iOS'ta şart.
 *  - Ekran uyanık kalır (oyun sırasında telefon kararmaz).
 *  - Android geri tuşu: oyunda duraklatır, diğer ekranlarda ana ekrana döner, ana ekranda çıkar.
 *  - Uygulama arka plana atılınca oyun otomatik duraklar.
 *  - Durum çubuğu gizlenir, açılış ekranı oyun hazır olunca kapanır.
 */
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { StatusBar } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { KeepAwake } from '@capacitor-community/keep-awake';

if (Capacitor.isNativePlatform()) {
  document.documentElement.classList.add('native', 'native-' + Capacitor.getPlatform());

  /* Titreşim → Haptics */
  const vib = p => {
    const ms = Array.isArray(p) ? p.reduce((a, b, i) => (i % 2 ? a : a + b), 0) : Number(p) || 0;
    if (ms <= 0) return true;
    const style = ms >= 60 ? ImpactStyle.Heavy : ms >= 25 ? ImpactStyle.Medium : ImpactStyle.Light;
    Haptics.impact({ style }).catch(() => {});
    if (Array.isArray(p) && p.length > 2) setTimeout(() => Haptics.impact({ style }).catch(() => {}), (p[0] || 0) + (p[1] || 0));
    return true;
  };
  try { Object.defineProperty(navigator, 'vibrate', { value: vib, configurable: true }); } catch (e) {}

  /* Tam ekran düğmesi uygulamada gereksiz */
  const hideFs = () => { const b = document.getElementById('fsBtn'); if (b) b.hidden = true; };
  hideFs();
  document.addEventListener('DOMContentLoaded', hideFs);

  StatusBar.hide().catch(() => {});
  KeepAwake.keepAwake().catch(() => {});

  const ue = () => window.UE || null;

  App.addListener('backButton', () => {
    const u = ue();
    if (!u) return App.exitApp();
    if (u.screen === 'game') {
      if (u.playing) u.pause();
      else u.show('home');
      return;
    }
    if (u.screen !== 'home') return u.show('home');
    App.exitApp();
  });

  App.addListener('appStateChange', ({ isActive }) => {
    const u = ue();
    if (!isActive && u && u.screen === 'game' && u.playing) u.pause();
    if (isActive) StatusBar.hide().catch(() => {});
  });

  const hideSplash = () => SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => {});
  if (document.readyState === 'complete') setTimeout(hideSplash, 300);
  else window.addEventListener('load', () => setTimeout(hideSplash, 300));
}
