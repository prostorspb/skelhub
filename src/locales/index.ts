/**
 * Localization
 *
 * Adapted from nodeprint1/locales.ts
 */

export type Language = 'ru' | 'en';

export const translations = {
  ru: {
    app: {
      title: 'NodePrint',
      subtitle: 'Конструктор каркасов',
      engine: 'SKELCAD ENGINE',
    },
    commandBar: {
      placeholder: 'Опишите каркас или перетащите STL файл...',
    },
    modules: {
      frame: 'КАРКАС',
      builder: 'КОНСТРУКТОР',
      studio: 'СТУДИЯ',
    },
    toolbar: {
      select: 'Выбор (V)',
      draw: 'Рисование (L)',
      delete: 'Удаление (X)',
      undo: 'Отмена (Ctrl+Z)',
    },
    connectors: {
      title: 'КОННЕКТОРЫ',
      generate: 'СГЕНЕРИРОВАТЬ',
      generateAll: 'СГЕНЕРИРОВАТЬ ВСЕ',
      download: 'СКАЧАТЬ STL',
      downloadAll: 'СКАЧАТЬ ВСЕ',
      settings: 'НАСТРОЙКИ',
      coreSize: 'РАЗМЕР ЦЕНТРА',
      tolerance: 'ДОПУСК ПЕЧАТИ',
      style: 'СТИЛЬ',
      styleSphere: 'СФЕРА',
      styleCube: 'КУБ',
      stylePolygon: 'ПОЛИГОН',
      generating: 'Генерация...',
      generated: 'Сгенерировано',
      warnings: 'Предупреждения',
    },
    rods: {
      title: 'МАТЕРИАЛЫ',
      library: 'БИБЛИОТЕКА',
      cutList: 'СПИСОК РЕЗКИ',
      downloadCSV: 'СКАЧАТЬ CSV',
      profile: 'ПРОФИЛЬ',
      length: 'ДЛИНА',
      quantity: 'КОЛ-ВО',
      total: 'ВСЕГО',
    },
    export: {
      title: 'ЭКСПОРТ',
      quality: 'КАЧЕСТВО',
      qualityDraft: 'Черновик',
      qualityStandard: 'Стандарт',
      qualityHigh: 'Высокое',
      qualityUltra: 'Максимум',
      exportSTL: 'ЭКСПОРТ STL',
      exportZIP: 'СКАЧАТЬ ZIP',
      includeBOM: 'Включить список резки',
    },
    errors: {
      engineUnavailable: 'SKELCAD Engine недоступен',
      generateFailed: 'Ошибка генерации',
      exportFailed: 'Ошибка экспорта',
    },
    views: {
      top: 'ВЕРХ',
      front: 'ФРОНТ',
      right: 'ПРАВО',
      iso: 'ИЗО',
    },
  },
  en: {
    app: {
      title: 'NodePrint',
      subtitle: 'Frame Structure Designer',
      engine: 'SKELCAD ENGINE',
    },
    commandBar: {
      placeholder: 'Describe a frame or drop STL file...',
    },
    modules: {
      frame: 'FRAME',
      builder: 'BUILDER',
      studio: 'STUDIO',
    },
    toolbar: {
      select: 'Select (V)',
      draw: 'Draw (L)',
      delete: 'Delete (X)',
      undo: 'Undo (Ctrl+Z)',
    },
    connectors: {
      title: 'CONNECTORS',
      generate: 'GENERATE',
      generateAll: 'GENERATE ALL',
      download: 'DOWNLOAD STL',
      downloadAll: 'DOWNLOAD ALL',
      settings: 'SETTINGS',
      coreSize: 'CORE SIZE',
      tolerance: 'PRINT TOLERANCE',
      style: 'STYLE',
      styleSphere: 'SPHERE',
      styleCube: 'CUBE',
      stylePolygon: 'POLYGON',
      generating: 'Generating...',
      generated: 'Generated',
      warnings: 'Warnings',
    },
    rods: {
      title: 'MATERIALS',
      library: 'LIBRARY',
      cutList: 'CUT LIST',
      downloadCSV: 'DOWNLOAD CSV',
      profile: 'PROFILE',
      length: 'LENGTH',
      quantity: 'QTY',
      total: 'TOTAL',
    },
    export: {
      title: 'EXPORT',
      quality: 'QUALITY',
      qualityDraft: 'Draft',
      qualityStandard: 'Standard',
      qualityHigh: 'High',
      qualityUltra: 'Ultra',
      exportSTL: 'EXPORT STL',
      exportZIP: 'DOWNLOAD ZIP',
      includeBOM: 'Include cut list',
    },
    errors: {
      engineUnavailable: 'SKELCAD Engine unavailable',
      generateFailed: 'Generation failed',
      exportFailed: 'Export failed',
    },
    views: {
      top: 'TOP',
      front: 'FRONT',
      right: 'RIGHT',
      iso: 'ISO',
    },
  },
};

export type TranslationKey = keyof typeof translations.en;

export function getTranslations(lang: Language) {
  return translations[lang];
}
