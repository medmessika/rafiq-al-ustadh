package dz.messika.teacherassistant.latest;

import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.Executor;

/**
 * فتح قفل التطبيق بالبصمة بواجهة أندرويد الأصلية
 * (android.hardware.biometrics، منذ API 28) دون مكتبة خارجية.
 * الرقم السري يبقى احتياطًا دائمًا في واجهة التطبيق؛ هذه
 * الإضافة لا تخزن أي بيانات بصمة، النظام وحده يتحقق.
 */
@CapacitorPlugin(name = "Biometric")
public class BiometricPlugin extends Plugin {

    @PluginMethod
    public void checkAvailability(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            result.put("available", false);
            result.put("reason", "unsupported");
            call.resolve(result);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            BiometricManager manager = getContext().getSystemService(BiometricManager.class);
            int status = manager == null
                ? BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE
                : (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    : manager.canAuthenticate());
            result.put("available", status == BiometricManager.BIOMETRIC_SUCCESS);
            result.put("reason", status == BiometricManager.BIOMETRIC_SUCCESS ? "ready"
                : status == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED ? "none-enrolled"
                : status == BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE ? "no-hardware"
                : "unavailable");
            call.resolve(result);
            return;
        }
        // API 28: لا توجد canAuthenticate؛ نعتبرها متاحة ونترك
        // موجه النظام يقرر، مع بقاء الرقم السري احتياطًا.
        result.put("available", true);
        result.put("reason", "ready");
        call.resolve(result);
    }

    @PluginMethod
    public void authenticate(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            call.reject("البصمة غير مدعومة في هذا الإصدار من أندرويد.");
            return;
        }
        String title = call.getString("title", "فتح قفل التطبيق");
        String subtitle = call.getString("subtitle", "استعمل بصمتك أو الرقم السري");
        String negative = call.getString("negativeButton", "استعمال الرقم السري");
        Executor executor = getContext().getMainExecutor();
        BiometricPrompt.Builder builder = new BiometricPrompt.Builder(getContext())
            .setTitle(title)
            .setSubtitle(subtitle)
            .setNegativeButton(negative, executor, (dialog, which) -> call.reject("cancelled"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            builder.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG);
        }
        BiometricPrompt prompt = builder.build();
        prompt.authenticate(
            new CancellationSignal(),
            executor,
            new BiometricPrompt.AuthenticationCallback() {
                @Override
                public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    JSObject out = new JSObject();
                    out.put("verified", true);
                    call.resolve(out);
                }

                @Override
                public void onAuthenticationError(int errorCode, CharSequence errString) {
                    call.reject(errString == null ? "تعذر التحقق بالبصمة." : errString.toString());
                }

                @Override
                public void onAuthenticationFailed() {
                    // محاولة فاشلة واحدة؛ يبقى الموجه مفتوحًا لمحاولة أخرى.
                }
            }
        );
    }
}
