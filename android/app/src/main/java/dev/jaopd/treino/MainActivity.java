package dev.jaopd.treino;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WidgetBridgePlugin.class);
        registerPlugin(RestAlarmPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void onPause() {
        super.onPause();
        // The theme may have changed in the app: recolour the home-screen flame and the launcher icon.
        FlameWidget.refresh(this);
        LauncherIcon.sync(this);
    }
}
