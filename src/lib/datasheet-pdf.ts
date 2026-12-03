import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface DataSheetPdfColumn<Row> {
  header: string;
  value: (row: Row) => string;
}

export interface DataSheetPdfOptions<Row> {
  title: string;
  subtitle: string;
  filename: string;
  columns: readonly DataSheetPdfColumn<Row>[];
  rows: readonly Row[];
}

export function downloadDataSheetPdf<Row extends object>(options: DataSheetPdfOptions<Row>) {
  const document = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();

  document.setFont('helvetica', 'bold');
  document.setFontSize(18);
  document.text(options.title, 14, 16);
  document.setFont('helvetica', 'normal');
  document.setFontSize(9);
  document.text(options.subtitle, 14, 22);
  document.text(
    `Generated ${new Date().toLocaleString('en-PH')}`,
    pageWidth - 14,
    22,
    { align: 'right' }
  );

  autoTable(document, {
    startY: 28,
    head: [options.columns.map((column) => column.header)],
    body: options.rows.map((row) => options.columns.map((column) => column.value(row))),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
    headStyles: { fillColor: [24, 76, 80], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [241, 247, 246] },
    margin: { left: 14, right: 14, bottom: 14 },
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: 0,
  });

  const pageCount = document.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    document.setPage(pageNumber);
    document.setFontSize(8);
    document.setTextColor(100);
    document.text(`Page ${pageNumber} of ${pageCount}`, pageWidth - 14, pageHeight - 7, {
      align: 'right',
    });
  }

  document.save(options.filename);
}
