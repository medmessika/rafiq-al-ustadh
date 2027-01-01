package dz.messika.teacherassistant.latest;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import androidx.core.content.FileProvider;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;

/**
 * عرض PDF داخل التطبيق دون إنترنت باستعمال PdfRenderer الأصلي.
 * تُرسم الصفحة المطلوبة فقط وتُعاد صورة JPEG إلى الواجهة،
 * فلا تُحمَّل كل الصفحات في الذاكرة دفعة واحدة.
 */
@CapacitorPlugin(name = "DocumentViewer")
public class DocumentViewerPlugin extends Plugin {
    private PdfRenderer renderer;
    private ParcelFileDescriptor descriptor;
    private File currentFile;

    private synchronized void closeCurrent() {
        try {
            if (renderer != null) renderer.close();
        } catch (Exception ignored) {
        }
        try {
            if (descriptor != null) descriptor.close();
        } catch (Exception ignored) {
        }
        renderer = null;
        descriptor = null;
        if (currentFile != null) {
            //noinspection ResultOfMethodCallIgnored
            currentFile.delete();
            currentFile = null;
        }
    }

    @PluginMethod
    public synchronized void openPdf(PluginCall call) {
        String base64 = call.getString("base64", "");
        if (base64 == null || base64.isEmpty()) {
            call.reject("ملف PDF فارغ.");
            return;
        }
        try {
            closeCurrent();
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            File dir = new File(getContext().getCacheDir(), "lesson-library");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("تعذر تجهيز مجلد عرض الوثيقة.");
                return;
            }
            currentFile = new File(dir, "current-document.pdf");
            try (FileOutputStream out = new FileOutputStream(currentFile)) {
                out.write(bytes);
            }
            descriptor = ParcelFileDescriptor.open(
                currentFile, ParcelFileDescriptor.MODE_READ_ONLY);
            renderer = new PdfRenderer(descriptor);
            JSObject result = new JSObject();
            result.put("pageCount", renderer.getPageCount());
            call.resolve(result);
        } catch (Exception error) {
            closeCurrent();
            call.reject("تعذر فتح ملف PDF داخل التطبيق.");
        }
    }

    @PluginMethod
    public synchronized void renderPage(PluginCall call) {
        if (renderer == null) {
            call.reject("لا توجد وثيقة PDF مفتوحة.");
            return;
        }
        int pageIndex = call.getInt("page", 0);
        int requestedWidth = call.getInt("width", 1200);
        int width = Math.max(600, Math.min(1800, requestedWidth));
        if (pageIndex < 0 || pageIndex >= renderer.getPageCount()) {
            call.reject("رقم الصفحة غير صالح.");
            return;
        }
        PdfRenderer.Page page = null;
        Bitmap bitmap = null;
        try {
            page = renderer.openPage(pageIndex);
            int height = Math.max(1, Math.round(width * (float) page.getHeight() / page.getWidth()));
            bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bitmap);
            canvas.drawColor(Color.WHITE);
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.JPEG, 88, out);
            JSObject result = new JSObject();
            result.put("page", pageIndex);
            result.put("pageCount", renderer.getPageCount());
            result.put("imageDataUrl",
                "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("تعذر رسم صفحة PDF.");
        } finally {
            if (page != null) page.close();
            if (bitmap != null) bitmap.recycle();
        }
    }

    /**
     * فتح الوثيقة الأصلية (Word) في تطبيق Office على الهاتف كما هي،
     * بجدولها وتنسيقها الأصليين، عبر FileProvider وIntent عرض.
     */
    @PluginMethod
    public void openExternal(PluginCall call) {
        String base64 = call.getString("base64", "");
        String fileName = call.getString("fileName", "document.docx");
        String mimeType = call.getString("mimeType", "");
        if (base64 == null || base64.isEmpty()) {
            call.reject("ملف الوثيقة فارغ.");
            return;
        }
        if (fileName == null || fileName.trim().isEmpty()) fileName = "document.docx";
        fileName = fileName.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (mimeType == null || mimeType.trim().isEmpty()) {
            mimeType = fileName.toLowerCase().endsWith(".doc")
                ? "application/msword"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        }
        try {
            byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
            File dir = new File(getContext().getCacheDir(), "lesson-library");
            if (!dir.exists() && !dir.mkdirs()) {
                call.reject("تعذر تجهيز مجلد فتح الوثيقة.");
                return;
            }
            File file = new File(dir, fileName);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(bytes);
            }
            Uri uri = FileProvider.getUriForFile(
                getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, mimeType);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException error) {
            call.reject("لا يوجد على هاتفك تطبيق يفتح ملفات Word. ثبّت برنامج Office ثم حاول مرة أخرى، أو استعمل النص المستخرج أسفل هذه الشاشة.");
        } catch (Exception error) {
            call.reject("تعذر فتح الوثيقة الأصلية في تطبيق آخر.");
        }
    }

    @PluginMethod
    public synchronized void closePdf(PluginCall call) {
        closeCurrent();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        closeCurrent();
        super.handleOnDestroy();
    }
}
