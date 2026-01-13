import React, { useState } from 'react';
import { useStore } from '../store';
import { X, Sparkles, Loader2 } from 'lucide-react';

const ClarificationForm: React.FC = () => {
  const {
    aiFlowState,
    submitClarifications,
    generateFromClarified,
    resetAIFlow,
    language
  } = useStore();

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleOptionSelect = (questionIndex: number, value: string) => {
    setAnswers(prev => ({
      ...prev,
      [`q${questionIndex}`]: value
    }));
  };

  const handleTextInput = (questionIndex: number, value: string) => {
    setAnswers(prev => ({
      ...prev,
      [`q${questionIndex}`]: value
    }));
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    submitClarifications(answers);
    await generateFromClarified();
    setIsSubmitting(false);
  };

  const handleCancel = () => {
    resetAIFlow();
  };

  if (aiFlowState.clarifications.length === 0) return null;

  return (
    <div className="bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-white">
          <Sparkles size={16} />
          <span className="text-xs font-black uppercase">
            {language === 'ru' ? 'Уточните параметры' : 'Specify Parameters'}
          </span>
        </div>
        <button
          onClick={handleCancel}
          className="p-1 hover:bg-white/20 rounded-lg transition-colors text-white/80 hover:text-white"
        >
          <X size={16} />
        </button>
      </div>

      {/* Original Prompt */}
      <div className="px-4 py-2 bg-slate-50 border-b border-slate-100">
        <div className="text-[10px] font-bold text-slate-400 uppercase mb-1">
          {language === 'ru' ? 'Ваш запрос' : 'Your request'}
        </div>
        <div className="text-sm text-slate-700 font-medium truncate">
          "{aiFlowState.originalPrompt}"
        </div>
      </div>

      {/* Questions */}
      <div className="p-4 space-y-4 max-h-[300px] overflow-y-auto">
        {aiFlowState.clarifications.map((clarification, index) => (
          <div key={index} className="space-y-2">
            <div className="text-xs font-bold text-slate-700">
              {clarification.question}
            </div>

            {clarification.fieldType === 'select' && (
              <div className="grid grid-cols-2 gap-2">
                {clarification.options.map((option, optIndex) => (
                  <button
                    key={optIndex}
                    onClick={() => handleOptionSelect(index, option.value)}
                    className={`p-3 rounded-xl text-xs font-bold transition-all text-left ${
                      answers[`q${index}`] === option.value
                        ? 'bg-blue-600 text-white shadow-lg'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            )}

            {clarification.fieldType === 'number' && (
              <input
                type="number"
                value={answers[`q${index}`] || ''}
                onChange={(e) => handleTextInput(index, e.target.value)}
                placeholder={language === 'ru' ? 'Введите значение...' : 'Enter value...'}
                className="w-full bg-slate-100 border-none rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 ring-blue-500"
              />
            )}

            {clarification.fieldType === 'text' && (
              <input
                type="text"
                value={answers[`q${index}`] || ''}
                onChange={(e) => handleTextInput(index, e.target.value)}
                placeholder={language === 'ru' ? 'Введите текст...' : 'Enter text...'}
                className="w-full bg-slate-100 border-none rounded-xl px-4 py-3 text-sm font-medium outline-none focus:ring-2 ring-blue-500"
              />
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-2">
        <button
          onClick={handleCancel}
          className="px-4 py-2 text-slate-500 hover:text-slate-700 text-xs font-bold uppercase transition-colors"
        >
          {language === 'ru' ? 'Отмена' : 'Cancel'}
        </button>
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className="px-6 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black uppercase hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center gap-2 shadow-lg shadow-blue-200"
        >
          {isSubmitting ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              {language === 'ru' ? 'Генерация...' : 'Generating...'}
            </>
          ) : (
            <>
              <Sparkles size={14} />
              {language === 'ru' ? 'Сгенерировать' : 'Generate'}
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export default ClarificationForm;
