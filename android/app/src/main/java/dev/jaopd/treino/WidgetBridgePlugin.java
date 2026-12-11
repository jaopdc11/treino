package dev.jaopd.treino;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Receives the weight summary from the web layer and pushes it to the home-screen widget. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor ed = ctx.getSharedPreferences(WeightWidget.PREFS, Context.MODE_PRIVATE).edit();
        ed.putString("day", call.getString("day", ""));
        ed.putBoolean("hasKg", Boolean.TRUE.equals(call.getBoolean("hasKg", false)));
        ed.putBoolean("hasAvg", Boolean.TRUE.equals(call.getBoolean("hasAvg", false)));
        ed.putBoolean("hasRate", Boolean.TRUE.equals(call.getBoolean("hasRate", false)));
        ed.putFloat("kg", call.getFloat("kg", 0f));
        ed.putFloat("avg7", call.getFloat("avg7", 0f));
        ed.putFloat("rate", call.getFloat("rate", 0f));
        ed.apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        ComponentName cn = new ComponentName(ctx, WeightWidget.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        Intent i = new Intent(ctx, WeightWidget.class);
        i.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        ctx.sendBroadcast(i);
        call.resolve();
    }
}
