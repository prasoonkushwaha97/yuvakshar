import React from "react";
import Link from "next/link";
import { LayoutGrid, MessageSquare } from "lucide-react";

/**
 * D-08: Separate Groups module has been retired from active Chaupal workflows.
 * Historical group records remain safely preserved in the database without exposure.
 */
export default function DeprecatedGroupsPage() {
  return (
    <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
      <LayoutGrid className="w-10 h-10 mx-auto text-[#f97316]" />
      <h2 className="font-serif font-bold text-2xl text-slate-900 dark:text-white">
        समूह अब चर्चा कक्ष में एकीकृत हैं
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
        युवाक्षर चौपाल 2.0 में अलग समूह मॉड्यूल को हटाकर स्थायी सार्वजनिक <strong>चर्चा कक्ष</strong> और <strong>मुख्य चौपाल</strong> को अपनाया गया है। ऐतिहासिक डेटा सुरक्षित रखा गया है।
      </p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Link
          href="/community/discussion"
          className="px-5 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold"
        >
          चर्चा कक्ष देखें
        </Link>
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200"
        >
          <MessageSquare className="w-4 h-4" /> मुख्य चौपाल
        </Link>
      </div>
    </div>
  );
}
