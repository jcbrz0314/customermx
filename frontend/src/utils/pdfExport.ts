import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Event, DashboardAnalytics } from '../types';

/**
 * Exporta un evento individual a PDF.
 *
 * El contenido se captura como imagen y se reparte en hojas A4 buscando puntos de corte
 * "seguros" para no partir líneas de texto, fotos ni otros bloques:
 *  - `[data-pdf-page-break]`: el elemento siempre empieza en una hoja nueva (p. ej. las fotos).
 *  - `[data-pdf-avoid-break]`, imágenes, chips y cada línea de texto: no se cortan a la mitad.
 */
export const exportEventToPDF = async (event: Event, elementId: string = 'event-detail-content') => {
  try {
    const element = document.getElementById(elementId);
    if (!element) {
      throw new Error('Elemento no encontrado para exportar');
    }

    // Medir posiciones ANTES de capturar (en px de pantalla, relativas al elemento)
    const rootRect = element.getBoundingClientRect();
    const relTop = (r: DOMRect) => r.top - rootRect.top;

    const forcedBreaksCss: number[] = [];
    element.querySelectorAll<HTMLElement>('[data-pdf-page-break]').forEach((el) => {
      forcedBreaksCss.push(relTop(el.getBoundingClientRect()));
    });

    const avoidRangesCss: Array<[number, number]> = [];
    const addRange = (r: DOMRect) => {
      if (r.height > 0) avoidRangesCss.push([relTop(r), relTop(r) + r.height]);
    };
    element
      .querySelectorAll<HTMLElement>('[data-pdf-avoid-break], img, .MuiChip-root')
      .forEach((el) => addRange(el.getBoundingClientRect()));
    // Cada línea de texto por separado, para que un comentario largo pueda continuar en la
    // siguiente hoja sin cortar una línea a la mitad.
    element.querySelectorAll<HTMLElement>('.MuiTypography-root').forEach((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      Array.from(range.getClientRects()).forEach((r) => addRange(r));
    });

    const canvas = await html2canvas(element, {
      scale: 2,
      logging: false,
      useCORS: true,
      backgroundColor: '#ffffff',
    });

    // Conversión px de pantalla -> px del canvas
    const ratio = canvas.height / rootRect.height;
    const forcedBreaks = forcedBreaksCss.map((y) => Math.round(y * ratio)).sort((a, b) => a - b);
    const avoidRanges = avoidRangesCss.map(
      ([a, b]) => [Math.floor(a * ratio), Math.ceil(b * ratio)] as [number, number]
    );

    // Medidas de página (A4 con márgenes de 10 mm)
    const marginMm = 10;
    const imgWidthMm = 190;
    const pageContentMm = 297 - marginMm * 2;
    const pxPerMm = canvas.width / imgWidthMm;
    const pagePx = Math.floor(pageContentMm * pxPerMm);

    const findPageEnd = (pageStart: number): number => {
      let end = Math.min(pageStart + pagePx, canvas.height);

      // Salto de página forzado dentro de esta hoja
      const forced = forcedBreaks.find((b) => b > pageStart + 1 && b < end);
      if (forced !== undefined) return forced;
      if (end >= canvas.height) return end;

      // Subir el corte hasta que no atraviese ningún bloque protegido
      let changed = true;
      while (changed) {
        changed = false;
        for (const [top, bottom] of avoidRanges) {
          if (top < end && bottom > end && top > pageStart) {
            end = top;
            changed = true;
          }
        }
      }
      // Si no hay punto seguro (bloque más alto que una hoja), cortar en el límite
      return end > pageStart ? end : Math.min(pageStart + pagePx, canvas.height);
    };

    const pdf = new jsPDF('p', 'mm', 'a4');
    let pageStart = 0;
    let firstPage = true;

    while (pageStart < canvas.height - 1) {
      const pageEnd = findPageEnd(pageStart);
      const sliceHeight = pageEnd - pageStart;

      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceHeight;
      const ctx = slice.getContext('2d');
      if (!ctx) throw new Error('No se pudo generar la página del PDF');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, pageStart, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

      if (!firstPage) pdf.addPage();
      pdf.addImage(
        slice.toDataURL('image/jpeg', 0.92),
        'JPEG',
        marginMm,
        marginMm,
        imgWidthMm,
        sliceHeight / pxPerMm
      );

      firstPage = false;
      pageStart = pageEnd;
    }

    const fileName = `evento_${event.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
    pdf.save(fileName);

    return true;
  } catch (error) {
    console.error('Error al exportar evento a PDF:', error);
    throw error;
  }
};

/**
 * Exporta el dashboard de analytics a PDF
 */
export const exportDashboardToPDF = async (
  analytics: DashboardAnalytics,
  filters?: { year?: number; brandId?: string }
) => {
  try {
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 15;
    let currentY = margin;

    // Función helper para agregar título
    const addTitle = (text: string, fontSize: number = 16) => {
      pdf.setFontSize(fontSize);
      pdf.setFont('helvetica', 'bold');
      pdf.text(text, margin, currentY);
      currentY += 8;
    };

    // Función helper para agregar texto normal
    const addText = (text: string, fontSize: number = 10) => {
      pdf.setFontSize(fontSize);
      pdf.setFont('helvetica', 'normal');
      pdf.text(text, margin, currentY);
      currentY += 6;
    };

    // Función helper para verificar nueva página
    const checkNewPage = (spaceNeeded: number = 20) => {
      if (currentY + spaceNeeded > pageHeight - margin) {
        pdf.addPage();
        currentY = margin;
      }
    };

    // Título principal
    addTitle('Reporte de Analytics - CustomerMX', 18);

    // Fecha y filtros
    pdf.setFontSize(9);
    pdf.setTextColor(100);
    addText(`Generado: ${new Date().toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })}`);

    if (filters?.year) {
      addText(`Año: ${filters.year}`);
    }

    currentY += 5;
    pdf.setTextColor(0);

    // KPIs principales
    checkNewPage(40);
    addTitle('Métricas Generales', 14);

    const kpis = [
      { label: 'Total de Eventos', value: analytics.totals.total_events },
      { label: 'Total de Asistentes', value: analytics.totals.total_attendees.toLocaleString() },
      { label: 'Total de Leads', value: analytics.totals.total_leads.toLocaleString() },
      { label: 'Total de Prospectos', value: analytics.totals.total_prospects.toLocaleString() },
      { label: 'Promedio de Asistentes', value: analytics.totals.average_attendees.toFixed(0) },
      { label: 'Rating Promedio', value: analytics.totals.average_rating.toFixed(2) },
    ];

    kpis.forEach(kpi => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(`${kpi.label}:`, margin, currentY);
      pdf.setFont('helvetica', 'normal');
      pdf.text(String(kpi.value), margin + 70, currentY);
      currentY += 6;
    });

    // Métricas por marca
    if (analytics.by_brand.length > 0) {
      checkNewPage(50);
      currentY += 5;
      addTitle('Métricas por Marca', 14);

      analytics.by_brand.forEach((brand, index) => {
        checkNewPage(15);
        pdf.setFont('helvetica', 'bold');
        addText(`${index + 1}. ${brand.brand_name}`);
        pdf.setFont('helvetica', 'normal');
        addText(`   Eventos: ${brand.event_count} | Asistentes: ${brand.total_attendees.toLocaleString()} | Rating: ${brand.average_rating.toFixed(2)}`);
      });
    }

    // Top vehículos
    if (analytics.top_vehicles.length > 0) {
      checkNewPage(50);
      currentY += 5;
      addTitle('Top 10 Vehículos Presentados', 14);

      analytics.top_vehicles.slice(0, 10).forEach((vehicle, index) => {
        checkNewPage(15);
        pdf.setFont('helvetica', 'bold');
        addText(`${index + 1}. ${vehicle.model_name} (${vehicle.brand_name})`);
        pdf.setFont('helvetica', 'normal');
        addText(`   Presentaciones: ${vehicle.times_presented} | Cantidad total: ${vehicle.total_quantity}`);
      });
    }

    // Métricas de conversión
    checkNewPage(40);
    currentY += 5;
    addTitle('Métricas de Conversión', 14);

    const conversion = analytics.conversion;
    addText(`Asistentes Totales: ${conversion.total_attendees.toLocaleString()}`);
    addText(`Leads Capturados: ${conversion.total_leads.toLocaleString()} (${conversion.lead_rate.toFixed(1)}%)`);
    addText(`Prospectos Calificados: ${conversion.total_prospects.toLocaleString()} (${conversion.prospect_rate.toFixed(1)}%)`);

    // Top distribuidores
    if (analytics.top_dealers.length > 0) {
      checkNewPage(50);
      currentY += 5;
      addTitle('Top Distribuidores', 14);

      analytics.top_dealers.slice(0, 10).forEach((dealer, index) => {
        checkNewPage(15);
        pdf.setFont('helvetica', 'bold');
        addText(`${index + 1}. ${dealer.dealer}`);
        pdf.setFont('helvetica', 'normal');
        addText(`   Rating: ${dealer.average_rating.toFixed(2)} | Eventos: ${dealer.event_count} | Asistentes: ${dealer.total_attendees.toLocaleString()}`);
      });
    }

    // Distribución por estado
    if (analytics.by_state.length > 0) {
      checkNewPage(50);
      currentY += 5;
      addTitle('Distribución por Estado', 14);

      analytics.by_state.forEach((state, index) => {
        checkNewPage(10);
        addText(`${state.state}: ${state.event_count} eventos, ${state.attendees.toLocaleString()} asistentes`);
      });
    }

    // Tipos de eventos
    if (analytics.by_event_type.length > 0) {
      checkNewPage(40);
      currentY += 5;
      addTitle('Distribución por Tipo de Evento', 14);

      analytics.by_event_type.forEach((type) => {
        checkNewPage(10);
        addText(`${type.event_type}: ${type.event_count} eventos, ${type.attendees.toLocaleString()} asistentes`);
      });
    }

    // Pie de página en cada página
    const pageCount = pdf.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8);
      pdf.setTextColor(150);
      pdf.text(
        `Página ${i} de ${pageCount}`,
        pageWidth / 2,
        pageHeight - 10,
        { align: 'center' }
      );
      pdf.text(
        'CustomerMX - Sistema de Gestión de Eventos',
        pageWidth - margin,
        pageHeight - 10,
        { align: 'right' }
      );
    }

    // Generar nombre de archivo
    const fileName = `analytics_dashboard_${filters?.year || 'todos'}_${new Date().toISOString().split('T')[0]}.pdf`;

    // Descargar
    pdf.save(fileName);

    return true;
  } catch (error) {
    console.error('Error al exportar dashboard a PDF:', error);
    throw error;
  }
};

/**
 * Captura un elemento específico y lo convierte a imagen para PDF
 */
export const captureElementAsImage = async (elementId: string): Promise<string> => {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error(`Elemento con ID "${elementId}" no encontrado`);
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    logging: false,
    useCORS: true,
    backgroundColor: '#ffffff',
  });

  return canvas.toDataURL('image/png');
};
