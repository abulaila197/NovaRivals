package expo.modules.novaframerate

import android.app.Activity
import android.os.Build
import android.view.Display
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * One fixed screen refresh rate while a game is on screen (src/lib/frameRate.native.ts). setRate(hz) picks the
 * display mode with the same resolution and the nearest refresh rate; setRate(0) gives the choice back to the phone.
 */
class NovaFrameRateModule : Module() {
  private fun display(a: Activity): Display? =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) a.display else @Suppress("DEPRECATION") a.windowManager.defaultDisplay

  private fun sameSize(d: Display): List<Display.Mode> {
    val cur = d.mode
    return d.supportedModes.filter { it.physicalWidth == cur.physicalWidth && it.physicalHeight == cur.physicalHeight }
  }

  override fun definition() = ModuleDefinition {
    Name("NovaFrameRate")

    Function("supportedRates") {
      val a = appContext.currentActivity ?: return@Function emptyList<Int>()
      val d = display(a) ?: return@Function emptyList<Int>()
      sameSize(d).map { it.refreshRate.roundToInt() }.distinct().sorted()
    }

    AsyncFunction("setRate") { hz: Double ->
      val a = appContext.currentActivity ?: return@AsyncFunction false
      val d = display(a) ?: return@AsyncFunction false
      val lp = a.window.attributes
      if (hz <= 0) {
        lp.preferredDisplayModeId = 0
      } else {
        val best = sameSize(d).minByOrNull { abs(it.refreshRate - hz) } ?: return@AsyncFunction false
        lp.preferredDisplayModeId = best.modeId
      }
      a.window.attributes = lp
      true
    }.runOnQueue(Queues.MAIN)
  }
}
