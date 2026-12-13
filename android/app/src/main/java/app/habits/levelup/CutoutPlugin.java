package app.habits.levelup;

import android.graphics.Rect;
import android.os.Build;
import android.view.Display;
import android.view.DisplayCutout;
import android.view.WindowInsets;
import androidx.annotation.RequiresApi;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Reports the phone's camera cutout (punch-hole / waterdrop / notch) so the
 * web app can decide whether to show its Dynamic-Island style Focus pill.
 * Display cutouts exist from Android 9 (API 28); older phones report none.
 */
@CapacitorPlugin(name = "Cutout")
public class CutoutPlugin extends Plugin {

    @PluginMethod
    public void getCutout(PluginCall call) {
        JSArray rects = new JSArray();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                readCutout(rects);
            } catch (Exception ignored) {
                // No cutout information available on this device.
            }
        }
        JSObject result = new JSObject();
        result.put("rects", rects);
        result.put("screenWidth", getActivity().getResources().getDisplayMetrics().widthPixels);
        call.resolve(result);
    }

    @RequiresApi(api = Build.VERSION_CODES.P)
    private void readCutout(JSArray rects) {
        DisplayCutout cutout = null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Display display = getActivity().getDisplay();
            if (display != null) cutout = display.getCutout();
        }
        if (cutout == null) {
            WindowInsets insets = getActivity().getWindow().getDecorView().getRootWindowInsets();
            if (insets != null) cutout = insets.getDisplayCutout();
        }
        if (cutout == null) return;
        for (Rect r : cutout.getBoundingRects()) {
            JSObject o = new JSObject();
            o.put("left", r.left);
            o.put("top", r.top);
            o.put("right", r.right);
            o.put("bottom", r.bottom);
            rects.put(o);
        }
    }
}
