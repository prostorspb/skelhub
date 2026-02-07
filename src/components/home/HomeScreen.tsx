/**
 * HomeScreen Component - Landing Page
 *
 * Service description landing page.
 * Shows what NodePrint is and how to get started.
 * Accessed via logo click in the top navigation.
 *
 * Supports light/dark theme via uiStore.
 */

import { ArrowRight, Box, Printer, Scissors, Download, Layers } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';

export function HomeScreen() {
  const language = useUIStore((s) => s.language);
  const theme = useUIStore((s) => s.theme);
  const goToCreate = useUIStore((s) => s.goToCreate);

  const isDark = theme === 'dark';

  const T = {
    tagline: language === 'ru'
      ? 'Создавайте печатные каркасы'
      : 'Design Printable Frames',
    subtitle: language === 'ru'
      ? 'Превращайте идеи в реальные конструкции с помощью 3D-печатных коннекторов и простых материалов'
      : 'Turn ideas into real structures with 3D-printed connectors and simple materials',
    getStarted: language === 'ru' ? 'Начать' : 'Get Started',
    howItWorks: language === 'ru' ? 'Как это работает' : 'How it works',
    features: language === 'ru' ? 'Возможности' : 'Features',
    step1Title: language === 'ru' ? 'Создайте каркас' : 'Design Your Frame',
    step1Desc: language === 'ru'
      ? 'Нарисуйте вручную, импортируйте STL или опишите словами'
      : 'Draw manually, import STL, or describe in words',
    step2Title: language === 'ru' ? 'Настройте параметры' : 'Configure Parameters',
    step2Desc: language === 'ru'
      ? 'Выберите материалы и размеры стержней'
      : 'Choose rod materials and dimensions',
    step3Title: language === 'ru' ? 'Экспортируйте' : 'Export',
    step3Desc: language === 'ru'
      ? 'Получите STL-файлы коннекторов и список деталей'
      : 'Get connector STL files and parts list',
    feature1Title: language === 'ru' ? 'AI Генерация' : 'AI Generation',
    feature1Desc: language === 'ru'
      ? 'Опишите что хотите построить — получите готовый каркас'
      : 'Describe what you want to build — get a ready frame',
    feature2Title: language === 'ru' ? 'STL Импорт' : 'STL Import',
    feature2Desc: language === 'ru'
      ? 'Преобразуйте любую 3D модель в каркасную структуру'
      : 'Convert any 3D model into a frame structure',
    feature3Title: language === 'ru' ? 'Умные коннекторы' : 'Smart Connectors',
    feature3Desc: language === 'ru'
      ? 'Автоматическая генерация коннекторов под любые углы'
      : 'Auto-generated connectors for any angle',
    feature4Title: language === 'ru' ? 'Готово к печати' : 'Print-Ready',
    feature4Desc: language === 'ru'
      ? 'Экспорт STL файлов оптимизированных для 3D печати'
      : 'Export STL files optimized for 3D printing',
  };

  // Theme-based classes
  const bgMain = isDark ? 'bg-slate-900' : 'bg-slate-50';
  const textPrimary = isDark ? 'text-white' : 'text-slate-900';
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-600';
  const textMuted = isDark ? 'text-slate-500' : 'text-slate-400';
  const bgCard = isDark ? 'bg-slate-800' : 'bg-white';
  const borderCard = isDark ? 'border-slate-700' : 'border-slate-200';
  const bgSection = isDark ? 'bg-slate-800/50' : 'bg-white';

  return (
    <div className={`w-full h-full ${bgMain} overflow-auto pt-16`}>
      {/* Hero Section */}
      <div className="max-w-5xl mx-auto px-8 py-16 text-center">
        {/* Logo */}
        <div className="inline-flex items-center justify-center w-24 h-24 bg-gradient-to-br from-blue-600 to-blue-700 rounded-3xl shadow-xl mb-8">
          <Box className="w-12 h-12 text-white" />
        </div>

        {/* Title */}
        <h1 className={`text-5xl font-black ${textPrimary} tracking-tight mb-4`}>
          NODEPRINT
        </h1>

        <p className="text-2xl font-bold text-blue-500 mb-4">
          {T.tagline}
        </p>

        <p className={`text-lg ${textSecondary} max-w-2xl mx-auto mb-10`}>
          {T.subtitle}
        </p>

        {/* CTA */}
        <button
          onClick={goToCreate}
          className="inline-flex items-center gap-3 px-8 py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg shadow-lg hover:bg-blue-700 hover:scale-105 transition-all"
        >
          {T.getStarted}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* How it Works */}
      <div className={`${bgSection} py-16`}>
        <div className="max-w-5xl mx-auto px-8">
          <h2 className={`text-sm font-black ${textMuted} uppercase tracking-wider text-center mb-12`}>
            {T.howItWorks}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="text-center">
              <div className={`w-16 h-16 ${isDark ? 'bg-blue-600/20' : 'bg-blue-100'} rounded-2xl flex items-center justify-center mx-auto mb-4`}>
                <Layers className="w-8 h-8 text-blue-500" />
              </div>
              <div className="text-xs font-black text-blue-500 mb-2">01</div>
              <h3 className={`font-bold ${textPrimary} mb-2`}>{T.step1Title}</h3>
              <p className={`text-sm ${textSecondary}`}>{T.step1Desc}</p>
            </div>

            {/* Step 2 */}
            <div className="text-center">
              <div className={`w-16 h-16 ${isDark ? 'bg-purple-600/20' : 'bg-purple-100'} rounded-2xl flex items-center justify-center mx-auto mb-4`}>
                <Scissors className="w-8 h-8 text-purple-500" />
              </div>
              <div className="text-xs font-black text-purple-500 mb-2">02</div>
              <h3 className={`font-bold ${textPrimary} mb-2`}>{T.step2Title}</h3>
              <p className={`text-sm ${textSecondary}`}>{T.step2Desc}</p>
            </div>

            {/* Step 3 */}
            <div className="text-center">
              <div className={`w-16 h-16 ${isDark ? 'bg-green-600/20' : 'bg-green-100'} rounded-2xl flex items-center justify-center mx-auto mb-4`}>
                <Download className="w-8 h-8 text-green-500" />
              </div>
              <div className="text-xs font-black text-green-500 mb-2">03</div>
              <h3 className={`font-bold ${textPrimary} mb-2`}>{T.step3Title}</h3>
              <p className={`text-sm ${textSecondary}`}>{T.step3Desc}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-5xl mx-auto px-8 py-16">
        <h2 className={`text-sm font-black ${textMuted} uppercase tracking-wider text-center mb-12`}>
          {T.features}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Feature 1 */}
          <div className={`${bgCard} rounded-2xl p-6 border ${borderCard}`}>
            <div className={`w-12 h-12 ${isDark ? 'bg-violet-600/20' : 'bg-violet-100'} rounded-xl flex items-center justify-center mb-4`}>
              <svg className="w-6 h-6 text-violet-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <h3 className={`font-bold ${textPrimary} mb-2`}>{T.feature1Title}</h3>
            <p className={`text-sm ${textSecondary}`}>{T.feature1Desc}</p>
          </div>

          {/* Feature 2 */}
          <div className={`${bgCard} rounded-2xl p-6 border ${borderCard}`}>
            <div className={`w-12 h-12 ${isDark ? 'bg-blue-600/20' : 'bg-blue-100'} rounded-xl flex items-center justify-center mb-4`}>
              <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </div>
            <h3 className={`font-bold ${textPrimary} mb-2`}>{T.feature2Title}</h3>
            <p className={`text-sm ${textSecondary}`}>{T.feature2Desc}</p>
          </div>

          {/* Feature 3 */}
          <div className={`${bgCard} rounded-2xl p-6 border ${borderCard}`}>
            <div className={`w-12 h-12 ${isDark ? 'bg-amber-600/20' : 'bg-amber-100'} rounded-xl flex items-center justify-center mb-4`}>
              <Box className="w-6 h-6 text-amber-500" />
            </div>
            <h3 className={`font-bold ${textPrimary} mb-2`}>{T.feature3Title}</h3>
            <p className={`text-sm ${textSecondary}`}>{T.feature3Desc}</p>
          </div>

          {/* Feature 4 */}
          <div className={`${bgCard} rounded-2xl p-6 border ${borderCard}`}>
            <div className={`w-12 h-12 ${isDark ? 'bg-green-600/20' : 'bg-green-100'} rounded-xl flex items-center justify-center mb-4`}>
              <Printer className="w-6 h-6 text-green-500" />
            </div>
            <h3 className={`font-bold ${textPrimary} mb-2`}>{T.feature4Title}</h3>
            <p className={`text-sm ${textSecondary}`}>{T.feature4Desc}</p>
          </div>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className={`${bgSection} py-16 text-center`}>
        <h2 className={`text-2xl font-bold ${textPrimary} mb-6`}>
          {language === 'ru' ? 'Готовы начать?' : 'Ready to start?'}
        </h2>
        <button
          onClick={goToCreate}
          className="inline-flex items-center gap-3 px-8 py-4 bg-blue-600 text-white rounded-2xl font-bold text-lg shadow-lg hover:bg-blue-700 hover:scale-105 transition-all"
        >
          {T.getStarted}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
