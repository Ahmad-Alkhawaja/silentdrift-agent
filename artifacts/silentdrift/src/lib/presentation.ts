import type { Simulation, Trace } from '@workspace/api-client-react';

/** Arabic renderings of existing tool results only: no detection, ROI or risk calculations. */
export function arabicExplanation(data: Simulation) {
  if (!data.drift.drift_flag) return 'لم يُرصد انحراف مستمر: يتطلب الإنذار زيادة تتجاوز 12٪ لثلاثة أيام متتالية. أُخذ الطقس وساعات التشغيل في الحسبان. استمر في المراقبة.';
  return `يتجاوز الاستهلاك خط الأساس المعدّل حسب الطقس بنسبة ${data.drift.percentage_deviation.toFixed(1)}٪، مع ${data.drift.consecutive_days} أيام متتالية فوق العتبة. تبلغ تكلفة الهدر التقديرية ${data.plan.daily_wasted_cost.toFixed(2)} دولار يوميًا. قارن تكلفة الفحص البالغة ${data.plan.maintenance_cost} دولار مع خسارة التوقف والمخزون المفترضة البالغة ${data.plan.downtime_loss} دولار. مراجعة المالك مطلوبة؛ الموافقة تسجّل النية فقط ولا تنفّذ أي حجز.`;
}

export function arabicEvidence(data: Simulation, context: string) {
  return `السياق: ${context}؛ ساعات التشغيل: ${data.current.operating_hours}؛ الانحراف بعد احتساب الطقس: ${data.drift.percentage_deviation.toFixed(1)}٪. هذه تقديرات توضيحية وليست احتمالات أعطال معتمدة.`;
}

export function arabicTraceSummary(trace: Trace, translate: (s: string) => string) {
  if (trace.step === 1) return `الاستهلاك المتوقع ${Number(trace.output.expected_kwh).toFixed(1)} ك.و.س بعد احتساب الطقس وساعات التشغيل.`;
  if (trace.step === 2) return `${trace.output.consecutive_days} أيام متتالية فوق عتبة الزيادة البالغة 12٪.`;
  return translate(trace.summary);
}

export const TOOL_LABELS: Record<string, string> = {
  weather_load_normalizer: 'Load normalization',
  utility_drift_detector: 'Sustained drift detection',
  equipment_fault_classifier: 'Equipment fault classification',
  maintenance_roi_planner: 'Maintenance ROI planning',
};
