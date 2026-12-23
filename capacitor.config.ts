import { CapacitorConfig } from '@capacitor/cli';

const config: any = {
  appId: 'com.AhmedLaila.Quran',
  appName: 'Quran Kareem',
  webDir: 'dist',
  backgroundColor: '#00000000',
  server: {
    androidScheme: 'https',
    allowNavigation: [
      '*.google.com',
      'accounts.google.com',
      'ssl.gstatic.com'
    ]
  },
  plugins: {
    SystemBars: {
      hidden: false,
      initialViewportFitValueHint: 'cover',
      insetsHandling: 'disable',
    },
    Keyboard: {
      resize: 'native' as any,
      style: 'dark' as any,
    },
    LocalNotifications: {
      // Holy Quran on Rehal Stand notification icon for top status bar (ic_stat_name)
      smallIcon: "ic_stat_name",
      iconColor: "#2E7D5E",
      sound: "chime.mp3",
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
};

export default config as CapacitorConfig;
