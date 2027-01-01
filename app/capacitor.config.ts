import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "dz.messika.teacherassistant.latest",
  appName: "رفيق الأستاذ",
  webDir: "android-web",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_teacher",
      iconColor: "#0F766E",
    },
  },
};

export default config;
