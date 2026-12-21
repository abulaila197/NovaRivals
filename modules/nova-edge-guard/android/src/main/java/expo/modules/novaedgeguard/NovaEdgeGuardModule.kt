package expo.modules.novaedgeguard

import android.graphics.Rect
import android.os.Build
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Keeps Android's edge back-swipe off a game board (src/lib/edgeGuard.native.ts). Each rect is [x, y, w, h] in dp,
 * window coordinates; an empty list hands the edges back to the system. Android 10+ only; Android honours at most
 * 200 dp of height per screen edge (the JS side keeps within that).
 */
class NovaEdgeGuardModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NovaEdgeGuard")

    AsyncFunction("set") { rects: List<List<Double>> ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return@AsyncFunction false
      val a = appContext.currentActivity ?: return@AsyncFunction false
      val view = a.window.decorView
      val dp = view.resources.displayMetrics.density
      view.systemGestureExclusionRects = rects.filter { it.size == 4 }.map {
        Rect((it[0] * dp).toInt(), (it[1] * dp).toInt(), ((it[0] + it[2]) * dp).toInt(), ((it[1] + it[3]) * dp).toInt())
      }
      true
    }.runOnQueue(Queues.MAIN)
  }
}
