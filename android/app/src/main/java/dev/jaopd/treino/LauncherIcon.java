package dev.jaopd.treino;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;

/**
 * Keeps the launcher icon in the colour of the theme chosen in the app, Duolingo style: the
 * manifest declares one activity-alias per theme and exactly one of them is enabled.
 */
final class LauncherIcon {

    private static final String[] THEMES = {"grafite", "oceano", "floresta", "brasa", "ametista"};
    private static final String[] ALIASES = {"IconGrafite", "IconOceano", "IconFloresta", "IconBrasa", "IconAmetista"};

    private LauncherIcon() {}

    /** Enables the alias of the current theme and disables the rest; does nothing if already in sync. */
    static void sync(Context ctx) {
        String theme = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("theme", null);
        int wanted = 0;
        for (int i = 0; i < THEMES.length; i++) {
            if (THEMES[i].equals(theme)) wanted = i;
        }

        PackageManager pm = ctx.getPackageManager();
        ComponentName target = alias(ctx, wanted);
        if (isEnabled(pm, target, wanted == 0)) {
            boolean othersOff = true;
            for (int i = 0; i < ALIASES.length; i++) {
                if (i != wanted && isEnabled(pm, alias(ctx, i), i == 0)) othersOff = false;
            }
            if (othersOff) return;
        }

        // Enable the new one first so the app is never left without a launcher entry.
        pm.setComponentEnabledSetting(target, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (int i = 0; i < ALIASES.length; i++) {
            if (i == wanted) continue;
            pm.setComponentEnabledSetting(alias(ctx, i), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
    }

    private static ComponentName alias(Context ctx, int i) {
        return new ComponentName(ctx.getPackageName(), LauncherIcon.class.getPackage().getName() + "." + ALIASES[i]);
    }

    /** State as the launcher sees it; DEFAULT falls back to the manifest value. */
    private static boolean isEnabled(PackageManager pm, ComponentName c, boolean manifestDefault) {
        int s = pm.getComponentEnabledSetting(c);
        if (s == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT) return manifestDefault;
        return s == PackageManager.COMPONENT_ENABLED_STATE_ENABLED;
    }
}
