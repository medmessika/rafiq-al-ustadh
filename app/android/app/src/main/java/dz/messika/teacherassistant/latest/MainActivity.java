package dz.messika.teacherassistant.latest;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BiometricPlugin.class);
        registerPlugin(DocumentViewerPlugin.class);
        registerPlugin(PrivacyPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
