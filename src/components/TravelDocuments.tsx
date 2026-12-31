import QRCode from 'qrcode';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { useState } from 'react';
import type { Booking } from '@/App';
import { Download, FileText, Printer } from 'lucide-react';

type DocumentKind = 'eticket' | 'boarding';

const fallbackPhoto = 'https://images.pexels.com/photos/16771428/pexels-photo-16771428.png?auto=compress&cs=tinysrgb&h=650&w=940';
const boardingFadedPhoto = 'https://images.pexels.com/photos/35910813/pexels-photo-35910813.jpeg?auto=compress&cs=tinysrgb&h=1200&w=800';

const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] as string));

const longDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' });

const boardingQrPayload = (booking: Booking) => `FLYERO|BP|${booking.booking_reference}|${booking.passenger_name}|${booking.travel_date}|SEAT:${booking.seat_number ?? '--'}|GROUP:${booking.boarding_group ?? '--'}|TKT:${booking.ticket_number ?? booking.booking_reference}`;

const ticketQrPayload = (booking: Booking) => `FLYERO|ET|${booking.booking_reference}|${booking.passenger_name}|${booking.travel_date}|PAX:${booking.passengers}|TOTAL:$${Number(booking.total_amount).toFixed(2)}`;

// A4 at 96dpi for the e-ticket; the boarding pass keeps its compact landscape size.
const ETICKET_WIDTH = 794;
const ETICKET_HEIGHT = 1123;
const BOARDING_WIDTH = 640;
const BOARDING_HEIGHT = 378;

const noticeText = 'Please arrive at the airport at least 45 minutes before your departure time. Check-in closes 30 minutes before departure.';

// Deterministic pseudo-barcode: bar widths vary with the booking reference so every pass looks unique.
const barcodeBars = (seed: string) => {
  let hash = 7;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return Array.from({ length: 48 }, () => {
    hash = (hash * 137 + 71) % 997;
    return 1 + (hash % 3);
  });
};

function buildDocumentHtml(booking: Booking, kind: DocumentKind, qrDataUrl: string) {
  const isBoarding = kind === 'boarding';
  const origin = booking.flights?.origin_city ?? 'Origin';
  const destination = booking.flights?.destination_city ?? 'Destination';
  const originCode = origin.slice(0, 3).toUpperCase();
  const destinationCode = destination.slice(0, 3).toUpperCase();
  const airline = booking.flights?.airline ?? 'Flyero';
  const photo = booking.flights?.image_url || fallbackPhoto;
  const title = isBoarding ? 'Boarding Pass' : 'E-Ticket';
  const seat = booking.seat_number ?? (isBoarding ? '--' : 'Pending check-in');
  const departureTime = booking.flights?.departure_time ?? '--:--';
  const arrivalTime = booking.flights?.arrival_time ?? '--:--';
  const gender = booking.passenger_gender || 'Not specified';
  const stopoverCities = String(booking.flights?.stopover_cities ?? '').split(',').map((city) => city.trim()).filter(Boolean);
  const stopoverLabel = stopoverCities.length ? stopoverCities.join(' → ') : 'Non-stop';

  if (isBoarding) {
    const infoCells = [
      ['Passenger', booking.passenger_name],
      ['Date', longDate(booking.travel_date)],
      ['Flight', booking.booking_reference],
      ['Airline', airline],
      ['Seat', seat],
      ['Boarding group', `Group ${booking.boarding_group ?? '--'}`],
      ['Ticket no.', booking.ticket_number ?? booking.booking_reference],
      ['Departure', departureTime],
    ];
    const cells = infoCells.map(([label, value]) => `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('');
    return `<div class="flydoc" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      .flydoc { width: ${BOARDING_WIDTH}px; height: ${BOARDING_HEIGHT}px; display: flex; flex-direction: column; background: #ffffff; color: #16243f; font-family: Arial, Helvetica, sans-serif; }
      .flydoc .cover { position: relative; height: 100px; background-size: cover; background-position: center; display: flex; align-items: flex-end; }
      .flydoc .cover:before { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, rgba(7, 22, 64, .93) 10%, rgba(13, 34, 100, .74) 55%, rgba(232, 85, 90, .38)); }
      .flydoc .cover-top { position: relative; display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 12px 20px; }
      .flydoc .brand { color: #fff; font: 800 17px Arial, sans-serif; }
      .flydoc .brand span { color: #ff5d5d; }
      .flydoc .badge { color: #fff; font-size: 7px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; background: rgba(255, 93, 93, .92); padding: 4px 9px; border-radius: 99px; }
      .flydoc .ribbon { display: flex; justify-content: space-between; align-items: center; background: linear-gradient(90deg, #e8555a, #ff4f54); color: #fff; padding: 6px 20px; font-size: 8px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
      .flydoc .pass-body { position: relative; display: grid; grid-template-columns: 96px 1fr 118px; gap: 14px; padding: 16px 20px 14px; background: #ffffff; flex: 1; overflow: hidden; }
      .flydoc .pass-photo { position: absolute; left: 0; top: 0; bottom: 0; width: 96px; opacity: .16; background-size: cover; background-position: center; }
      .flydoc .pass-photo:after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(255,255,255,0) 40%, #ffffff 100%); }
      .flydoc .pass-route { position: relative; display: flex; flex-direction: column; justify-content: center; gap: 3px; }
      .flydoc .pass-route .times { display: flex; align-items: center; gap: 8px; }
      .flydoc .pass-route .times b { font: 800 15px Arial, sans-serif; color: #0d2264; }
      .flydoc .pass-route .times i { flex: 1; border-top: 2px dashed #c9d4ec; position: relative; }
      .flydoc .pass-route .times i:after { content: ''; position: absolute; right: -1px; top: -4px; border-left: 7px solid #ff4f54; border-top: 4px solid transparent; border-bottom: 4px solid transparent; }
      .flydoc .pass-route .cities { display: flex; justify-content: space-between; color: #8b97aa; font-size: 7.5px; letter-spacing: 1px; text-transform: uppercase; }
      .flydoc .info-grid { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 7px 10px; align-content: center; }
      .flydoc .info-grid div small { display: block; color: #8b97aa; font-size: 6.5px; letter-spacing: 1.1px; text-transform: uppercase; }
      .flydoc .info-grid div strong { display: block; color: #16243f; font-size: 9px; margin-top: 1px; line-height: 1.3; }
      .flydoc .qr-side { border: 2px dashed #c9d4ec; border-radius: 10px; padding: 8px 7px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 5px; background: #fff; }
      .flydoc .qr-side img { width: 84px; height: 84px; display: block; }
      .flydoc .qr-side b { color: #16243f; font-size: 8px; text-align: center; }
      .flydoc .pass-footer { background: linear-gradient(90deg, #071640, #0d2264); color: #c3cfeb; padding: 8px 20px; display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 7px; border-top: 3px solid #ff4f54; }
      .flydoc .pass-footer b { color: #fff; font: 800 11px Arial, sans-serif; }
      .flydoc .pass-footer b span { color: #ff5d5d; }
      .flydoc .pass-footer .notice { flex: 1; text-align: center; letter-spacing: .3px; }
      .flydoc .barcode-strip { display: flex; align-items: center; gap: 16px; padding: 8px 20px; background: #fff; border-bottom: 1px solid #e3e9f6; }
      .flydoc .barcode-strip .bars { display: flex; align-items: stretch; gap: 2px; height: 30px; flex: 1; }
      .flydoc .barcode-strip .bars i { display: block; background: #101d3d; }
      .flydoc .barcode-strip small { color: #4a5a7d; font-size: 8px; letter-spacing: 1.5px; white-space: nowrap; }
    </style>
    <div class="cover" style="background-image: url('${esc(photo)}')">
      <div class="cover-top"><span class="brand">Flyero<span>.</span></span><span class="badge">Verified ${esc(title)}</span></div>
    </div>
    <div class="ribbon"><span>${esc(title)}</span><b>REF ${esc(booking.booking_reference)}</b></div>
    <div class="pass-body">
      <div class="pass-photo" style="background-image: url('${esc(boardingFadedPhoto)}')" />
      <div class="pass-route">
        <div class="times"><b>${esc(departureTime)}</b><i /><b>${esc(arrivalTime)}</b></div>
        <div class="cities"><span>${esc(originCode)} · ${esc(origin)}</span><span>${esc(destinationCode)} · ${esc(destination)}</span></div>
      </div>
      <div class="info-grid">${cells}</div>
      <div class="qr-side"><img src="${esc(qrDataUrl)}" /><b>Scan at the gate</b></div>
    </div>
    <div class="barcode-strip"><div class="bars">${barcodeBars(booking.booking_reference).map((width) => `<i style="width:${width}px" />`).join('')}</div><small>REF ${esc(booking.booking_reference)} · ${esc(title.toUpperCase())}</small></div>
    <div class="pass-footer"><b>Flyero<span>.</span></b><span class="notice">${esc(noticeText)}</span><span>flyero.com</span></div>
  </div>`;
  }

  const infoCells = [
    ['Passenger', booking.passenger_name],
    ['Gender', gender],
    ['Reference', booking.booking_reference],
    ['Date', longDate(booking.travel_date)],
    ['Departure time', departureTime],
    ['Arrival time', arrivalTime],
    ['From', `${originCode} — ${origin}`],
    ['To', `${destinationCode} — ${destination}`],
    ['Airline', airline],
    ['Cabin', 'Economy'],
    ['Seat', seat],
    ['Ticket no.', booking.ticket_number ?? booking.booking_reference],
    ['Passengers', String(booking.passengers)],
    ['Checked bags', String(booking.checked_bags ?? 0)],
    ['Stopovers', stopoverLabel],
    ['Total paid', `${Number(booking.total_amount).toLocaleString('en-US')}`],
    ['Status', 'Confirmed — paid'],
  ];
  const cells = infoCells.map(([label, value]) => `<div><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`).join('');
  return `<div class="flydoc" xmlns="http://www.w3.org/1999/xhtml">
    <style>
      .flydoc { width: ${ETICKET_WIDTH}px; height: ${ETICKET_HEIGHT}px; display: flex; flex-direction: column; background: #ffffff; color: #16243f; font-family: Arial, Helvetica, sans-serif; }
      .flydoc .cover { position: relative; height: 170px; background-size: cover; background-position: center; display: flex; align-items: flex-end; }
      .flydoc .cover:before { content: ''; position: absolute; inset: 0; background: linear-gradient(115deg, rgba(7, 22, 64, .93) 10%, rgba(13, 34, 100, .74) 55%, rgba(232, 85, 90, .38)); }
      .flydoc .cover-top { position: relative; display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 16px 30px; }
      .flydoc .cover-title { position: relative; width: 100%; padding: 0 30px 18px; color: #fff; }
      .flydoc .cover-title h1 { margin: 0; font: 800 30px Arial, sans-serif; letter-spacing: 1px; text-transform: uppercase; }
      .flydoc .cover-title p { margin: 4px 0 0; font-size: 11px; color: #d7e0f5; letter-spacing: .5px; }
      .flydoc .brand { color: #fff; font: 800 19px Arial, sans-serif; }
      .flydoc .brand span { color: #ff5d5d; }
      .flydoc .badge { color: #fff; font-size: 8px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; background: rgba(255, 93, 93, .92); padding: 5px 11px; border-radius: 99px; }
      .flydoc .ribbon { display: flex; justify-content: space-between; align-items: center; background: linear-gradient(90deg, #e8555a, #ff4f54); color: #fff; padding: 9px 30px; font-size: 10px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; }
      .flydoc .doc-body { display: grid; grid-template-columns: 1fr 150px; gap: 20px; padding: 24px 30px; background: #f7f9ff; flex: 1; }
      .flydoc .main-col { display: flex; flex-direction: column; gap: 18px; }
      .flydoc .route-panel { background: #fff; border: 1px solid #dde5f5; border-radius: 12px; padding: 18px 20px; }
      .flydoc .route-panel .times { display: flex; align-items: center; gap: 14px; }
      .flydoc .route-panel .times div small { display: block; color: #8b97aa; font-size: 8px; letter-spacing: 1.2px; text-transform: uppercase; }
      .flydoc .route-panel .times div b { display: block; font: 800 21px Arial, sans-serif; color: #0d2264; }
      .flydoc .route-panel .times div span { display: block; color: #4a5a7d; font-size: 10px; margin-top: 2px; }
      .flydoc .route-panel .times i { flex: 1; border-top: 2px dashed #c9d4ec; position: relative; }
      .flydoc .route-panel .times i:after { content: ''; position: absolute; right: -1px; top: -5px; border-left: 9px solid #ff4f54; border-top: 5px solid transparent; border-bottom: 5px solid transparent; }
      .flydoc .route-panel .duration { text-align: center; color: #8b97aa; font-size: 8.5px; letter-spacing: 1.5px; text-transform: uppercase; margin-top: 10px; }
      .flydoc .info-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px 18px; align-content: start; }
      .flydoc .info-grid div { background: #fff; border: 1px solid #dde5f5; border-radius: 9px; padding: 10px 12px; }
      .flydoc .info-grid div small { display: block; color: #8b97aa; font-size: 7.5px; letter-spacing: 1.2px; text-transform: uppercase; }
      .flydoc .info-grid div strong { display: block; color: #16243f; font-size: 11.5px; margin-top: 3px; line-height: 1.35; }
      .flydoc .qr-side { border: 2px dashed #c9d4ec; border-radius: 12px; padding: 14px 12px; display: flex; flex-direction: column; align-items: center; gap: 8px; background: #fff; align-self: start; }
      .flydoc .qr-side img { width: 118px; height: 118px; display: block; }
      .flydoc .qr-side b { color: #16243f; font-size: 9.5px; text-align: center; }
      .flydoc .qr-side span { color: #8b97aa; font-size: 8px; letter-spacing: 1px; text-transform: uppercase; }
      .flydoc .notice { display: flex; gap: 12px; align-items: flex-start; background: #fff8ec; border: 1px solid #f0dcb8; border-left: 4px solid #e8a13c; border-radius: 10px; padding: 13px 16px; }
      .flydoc .notice b { color: #8a5a13; font-size: 10.5px; letter-spacing: .8px; text-transform: uppercase; display: block; margin-bottom: 3px; }
      .flydoc .notice p { margin: 0; color: #6b5a35; font-size: 10.5px; line-height: 1.55; }
      .flydoc .doc-footer { background: linear-gradient(90deg, #071640, #0d2264); color: #c3cfeb; padding: 16px 30px; display: flex; justify-content: space-between; align-items: center; gap: 14px; font-size: 9px; border-top: 4px solid #ff4f54; }
      .flydoc .doc-footer b { color: #fff; font: 800 15px Arial, sans-serif; }
      .flydoc .doc-footer b span { color: #ff5d5d; }
      .flydoc .doc-footer .footer-notice { flex: 1; text-align: center; letter-spacing: .3px; }
    </style>
    <div class="cover" style="background-image: url('${esc(photo)}')">
      <div class="cover-top"><span class="brand">Flyero<span>.</span></span><span class="badge">Verified ${esc(title)}</span></div>
      <div class="cover-title"><h1>${esc(title)}</h1><p>REF ${esc(booking.booking_reference)} · Issued by Flyero</p></div>
    </div>
    <div class="ribbon"><span>Electronic ticket · Economy</span><b>REF ${esc(booking.booking_reference)}</b></div>
    <div class="doc-body">
      <div class="main-col">
        <div class="route-panel">
          <div class="times">
            <div><small>Departure</small><b>${esc(departureTime)}</b><span>${esc(originCode)} · ${esc(origin)}</span></div>
            <i />
            <div style="text-align: right"><small>Arrival</small><b>${esc(arrivalTime)}</b><span>${esc(destinationCode)} · ${esc(destination)}</span></div>
          </div>
          <div class="duration">${esc(longDate(booking.travel_date))}${stopoverCities.length ? ` · Via ${esc(stopoverLabel)}` : ' · Non-stop'}</div>
        </div>
        <div class="info-grid">${cells}</div>
      </div>
      <div class="qr-side"><img src="${esc(qrDataUrl)}" /><b>Scan to verify</b><span>${esc(booking.booking_reference)}</span></div>
    </div>
    <div class="notice"><div><b>Important arrival advisory</b><p>${esc(noticeText)}</p></div></div>
    <div class="doc-footer"><b>Flyero<span>.</span></b><span class="footer-notice">${esc(noticeText)}</span><span>flyero.com</span></div>
  </div>`;
}

let sharedLayer: HTMLDivElement | null = null;

function getLayer() {
  if (!sharedLayer) {
    sharedLayer = document.createElement('div');
    sharedLayer.style.cssText = `position: fixed; left: -10000px; top: 0; width: ${ETICKET_WIDTH}px;`;
    document.body.appendChild(sharedLayer);
  }
  return sharedLayer;
}

async function renderDocument(booking: Booking, kind: DocumentKind): Promise<string> {
  const qrDataUrl = await QRCode.toDataURL(kind === 'boarding' ? boardingQrPayload(booking) : ticketQrPayload(booking), { margin: 0, width: 220, color: { dark: '#101d3d', light: '#ffffff' } });
  const layer = getLayer();
  const host = document.createElement('div');
  host.innerHTML = buildDocumentHtml(booking, kind, qrDataUrl);
  const node = host.firstElementChild as HTMLElement;
  layer.appendChild(node);
  try {
    await document.fonts.ready;
    const canvas = await html2canvas(node, { scale: 2.4, backgroundColor: '#ffffff', useCORS: true, logging: false });
    return canvas.toDataURL('image/png');
  } finally {
    node.remove();
  }
}

async function downloadPng(booking: Booking, kind: DocumentKind) {
  const dataUrl = await renderDocument(booking, kind);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `flyero-${kind === 'boarding' ? 'boarding-pass' : 'e-ticket'}-${booking.booking_reference}.png`;
  link.click();
}

async function buildPdf(booking: Booking, kind: DocumentKind) {
  const dataUrl = await renderDocument(booking, kind);
  const isBoarding = kind === 'boarding';
  const width = isBoarding ? BOARDING_WIDTH : ETICKET_WIDTH;
  const height = isBoarding ? BOARDING_HEIGHT : ETICKET_HEIGHT;
  const pdf = new jsPDF({ unit: 'px', format: [width, height], orientation: isBoarding ? 'landscape' : 'portrait', hotfixes: ['px_scaling'] });
  pdf.addImage(dataUrl, 'PNG', 0, 0, width, height);
  return pdf;
}

async function downloadPdf(booking: Booking, kind: DocumentKind) {
  buildPdf(booking, kind).then((pdf) => pdf.save(`flyero-${kind === 'boarding' ? 'boarding-pass' : 'e-ticket'}-${booking.booking_reference}.pdf`));
}

async function printDocument(booking: Booking, kind: DocumentKind) {
  const pdf = await buildPdf(booking, kind);
  const blobUrl = pdf.output('bloburl') as unknown as string;
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 0; height: 0; border: 0;';
  frame.src = blobUrl;
  frame.onload = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); };
  document.body.appendChild(frame);
  setTimeout(() => { frame.remove(); URL.revokeObjectURL(blobUrl); }, 60000);
}

export const openETicket = (booking: Booking) => downloadPng(booking, 'eticket');
export const openBoardingPassDoc = (booking: Booking) => downloadPng(booking, 'boarding');
export const openETicketPdf = (booking: Booking) => downloadPdf(booking, 'eticket');
export const openBoardingPassPdf = (booking: Booking) => downloadPdf(booking, 'boarding');
export const printETicket = (booking: Booking) => printDocument(booking, 'eticket');
export const printBoardingPassDoc = (booking: Booking) => printDocument(booking, 'boarding');

export function DocumentDownloads({ booking, kind, className }: { booking: Booking; kind: DocumentKind; className?: string }) {
  const [busy, setBusy] = useState<'png' | 'pdf' | 'print' | null>(null);
  const run = async (target: 'png' | 'pdf' | 'print') => {
    setBusy(target);
    try {
      if (target === 'png') await downloadPng(booking, kind);
      else if (target === 'pdf') await downloadPdf(booking, kind);
      else await printDocument(booking, kind);
    } catch {
      setBusy(null);
      return;
    }
    setBusy(null);
  };
  const label = kind === 'boarding' ? 'boarding pass' : 'e-ticket';
  return <div className={className ?? 'boarding-actions'}>
    <button className="primary-button" disabled={busy !== null} onClick={() => void run('pdf')}><FileText size={17} /> {busy === 'pdf' ? 'Preparing…' : `Download ${label} PDF`}</button>
    <button className="outline-button" disabled={busy !== null} onClick={() => void run('print')}><Printer size={17} /> {busy === 'print' ? 'Opening…' : 'Print'}</button>
    <button className="outline-button" disabled={busy !== null} onClick={() => void run('png')}><Download size={17} /> {busy === 'png' ? 'Preparing…' : 'Save image'}</button>
  </div>;
}
