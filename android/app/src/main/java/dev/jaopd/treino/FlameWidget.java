package dev.jaopd.treino;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.os.Build;
import android.widget.RemoteViews;

/**
 * 1x1 animated stand-in for the app icon: the streak flame flickers through 24 frames and opens
 * the app on tap. The colour follows the theme chosen in the app, read from Capacitor Preferences.
 */
public class FlameWidget extends AppWidgetProvider {

    private static final int[] FRAMES = {
        R.id.flame_f1, R.id.flame_f2, R.id.flame_f3, R.id.flame_f4, R.id.flame_f5, R.id.flame_f6,
        R.id.flame_fi1, R.id.flame_fi2, R.id.flame_fi3, R.id.flame_fi4, R.id.flame_fi5, R.id.flame_fi6,
        R.id.flame_fm1, R.id.flame_fm2, R.id.flame_fm3, R.id.flame_fm4, R.id.flame_fm5, R.id.flame_fm6,
        R.id.flame_fm7, R.id.flame_fm8, R.id.flame_fm9, R.id.flame_fm10, R.id.flame_fm11, R.id.flame_fm12,
    };

    /** Theme id → accent, same values as src/theme.ts. */
    private static int accent(String theme) {
        if (theme == null) return 0xFFFF8A3D;
        switch (theme) {
            case "oceano": return 0xFF3DB8FF;
            case "floresta": return 0xFF34D399;
            case "brasa": return 0xFFFF5A4E;
            case "ametista": return 0xFFB794FF;
            default: return 0xFFFF8A3D;
        }
    }

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        render(ctx, mgr, ids);
    }

    /** Redraws every placed flame widget (call after the theme may have changed). */
    static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, FlameWidget.class));
        if (ids.length > 0) render(ctx, mgr, ids);
    }

    private static void render(Context ctx, AppWidgetManager mgr, int[] ids) {
        String theme = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).getString("theme", null);
        int color = accent(theme);

        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent pi = open == null
            ? null
            : PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        for (int id : ids) {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_flame);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                ColorStateList tint = ColorStateList.valueOf(color);
                v.setColorStateList(R.id.flame_glow, "setImageTintList", tint);
                for (int f : FRAMES) v.setColorStateList(f, "setImageTintList", tint);
            }
            if (pi != null) v.setOnClickPendingIntent(R.id.flame_root, pi);
            mgr.updateAppWidget(id, v);
        }
    }
}
