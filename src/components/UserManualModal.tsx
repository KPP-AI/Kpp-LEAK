import React, {useEffect, useRef, useState} from 'react';
import {jsPDF} from 'jspdf';
import {toPng} from 'html-to-image';
import {
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  CloudUpload,
  Crosshair,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  HardDrive,
  Layers,
  Loader2,
  LocateFixed,
  Lock,
  MapPin,
  Maximize2,
  Moon,
  Navigation,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sun,
  Table2,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';

interface UserManualModalProps {
  isOpen: boolean;
  autoDownload?: boolean;
  onAutoDownloadHandled?: () => void;
  onClose: () => void;
}

const APP_LOGO_SRC = '/assets/aistudio/_________________________2e00b14d.png';

const ManualPageFooter: React.FC<{page: number; total: number}> = ({
  page,
  total,
}) => (
  <div className="pt-3 mt-auto border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
    <span>
      คู่มือการใช้งาน · ระบบติดตามและจัดการจุดแตกรั่วท่อประปา กปภ.สาขากำแพงเพชร
    </span>
    <span className="font-medium text-slate-600 tabular-nums">
      หน้า {page} / {total}
    </span>
  </div>
);

const CalloutBadge: React.FC<{num: string | number; color?: string}> = ({
  num,
  color = 'bg-[#0A4DA2] text-white',
}) => (
  <span
    className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 shadow-xs ${color}`}
  >
    {num}
  </span>
);

export const UserManualModal: React.FC<UserManualModalProps> = ({
  isOpen,
  autoDownload = false,
  onAutoDownloadHandled,
  onClose,
}) => {
  const pagesRef = useRef<HTMLDivElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const handleDownloadPdf = async () => {
    const container = pagesRef.current;
    if (!container || isExporting) return;

    setIsExporting(true);
    setStatusMsg(null);
    try {
      const pageNodes = Array.from(
        container.querySelectorAll<HTMLElement>('[data-manual-page]')
      );
      if (pageNodes.length === 0) {
        throw new Error('ไม่พบหน้าเอกสารคู่มือ');
      }

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidthMm = pdf.internal.pageSize.getWidth();
      const pageHeightMm = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pageNodes.length; i++) {
        const node = pageNodes[i];
        const dataUrl = await toPng(node, {
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: false,
        });

        const imgProps = pdf.getImageProperties(dataUrl);
        const ratio = Math.min(
          pageWidthMm / imgProps.width,
          pageHeightMm / imgProps.height
        );
        const renderW = imgProps.width * ratio;
        const renderH = imgProps.height * ratio;
        const offsetX = (pageWidthMm - renderW) / 2;

        if (i > 0) pdf.addPage();
        pdf.addImage(
          dataUrl,
          'PNG',
          offsetX,
          0,
          renderW,
          renderH,
          undefined,
          'FAST'
        );
      }

      pdf.save(
        'คู่มือการใช้งาน_ระบบติดตามและจัดการจุดแตกรั่วท่อประปา_กปภ_กำแพงเพชร.pdf'
      );

      setStatusMsg({
        type: 'success',
        text: `ดาวน์โหลดไฟล์คู่มือ PDF ฉบับสมบูรณ์ (${pageNodes.length} หน้า) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text:
          err instanceof Error
            ? `ไม่สามารถสร้างไฟล์ PDF ได้: ${err.message}`
            : 'เกิดข้อผิดพลาดในการสร้างไฟล์ PDF',
      });
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !autoDownload) return;
    const timer = setTimeout(() => {
      void handleDownloadPdf().finally(() => {
        onAutoDownloadHandled?.();
      });
    }, 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoDownload]);

  if (!isOpen) return null;

  const totalPages = 6;

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-center justify-center p-2.5 sm:p-5 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="คู่มือการใช้งานระบบติดตามและจัดการจุดแตกรั่วท่อประปา"
    >
      <div className="bg-white text-slate-900 rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-gradient-to-r from-[#0A4999] via-[#1267CC] to-[#1A84E2] text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[#0A4999]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                คู่มือการใช้งานระบบติดตามและจัดการจุดแตกรั่วท่อประปา (ฉบับสมบูรณ์)
              </h2>
              <p className="text-[11px] sm:text-xs text-sky-100 truncate">
                กปภ.สาขากำแพงเพชร · คู่มือพร้อมภาพประกอบ 6 หน้า (ขนาด A4 ดาวน์โหลดเป็น PDF ได้ทันที)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl bg-white text-[#0A4999] hover:bg-sky-50 text-xs font-bold shadow-sm transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {isExporting ? 'กำลังสร้างไฟล์ PDF...' : 'ดาวน์โหลดคู่มือ PDF (.pdf)'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-white/85 hover:text-white hover:bg-white/15 transition-colors"
              aria-label="ปิดหน้าต่างคู่มือ"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`px-5 py-2.5 text-xs border-b shrink-0 flex items-center justify-between ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span>{statusMsg.text}</span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="underline text-[11px] ml-3"
            >
              ปิด
            </button>
          </div>
        )}

        {/* Scrollable A4 Pages Preview */}
        <div className="flex-1 overflow-y-auto thin-scrollbar bg-slate-200/80 p-3 sm:p-6">
          <div
            ref={pagesRef}
            className="flex flex-col items-center gap-6 min-w-max mx-auto"
          >
            {/* ==================== PAGE 1: COVER & OVERVIEW & ROLES ==================== */}
            <div
              data-manual-page="1"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-5">
                {/* Cover Banner */}
                <div className="rounded-2xl bg-gradient-to-r from-[#0A4999] via-[#1267CC] to-[#1C8EE9] text-white p-6 flex items-center gap-5 shadow-sm">
                  <div className="w-20 h-20 rounded-2xl bg-white p-2 flex items-center justify-center shrink-0 shadow-md">
                    <img
                      src={APP_LOGO_SRC}
                      alt="โลโก้ระบบรายการจุดแตกรั่ว"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-semibold tracking-wide mb-1.5">
                      USER MANUAL · คู่มือปฏิบัติงานภาคสนามและผู้ดูแลระบบ
                    </div>
                    <h1 className="text-xl font-bold leading-snug">
                      คู่มือการใช้งานระบบติดตามและจัดการจุดแตกรั่วท่อประปา
                    </h1>
                    <p className="text-xs text-sky-100 mt-1">
                      การประปาส่วนภูมิภาค (กปภ.) สาขากำแพงเพชร · ครอบคลุมพื้นที่จ่ายน้ำ DMA-01 ถึง DMA-20
                    </p>
                    <div className="text-[10.5px] text-sky-200 mt-1.5 leading-snug space-y-0.5">
                      <p>พัฒนาโดย # งานบริการและควบคุมน้ำสูญเสีย · #</p>
                      <p>#นายธวัชชัย ทองไทย หัวหน้างาน 8 # นายสามารถ บุญกัน นายช่างโยธา 6#</p>
                    </div>
                  </div>
                </div>

                {/* Section 1: Table of Contents & Overview */}
                <div className="grid grid-cols-12 gap-4 items-stretch">
                  <div className="col-span-7 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                    <h2 className="text-sm font-bold text-[#0A4999] flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      สารบัญเนื้อหาคู่มือ (6 หน้า)
                    </h2>
                    <ul className="text-[11.5px] text-slate-700 space-y-1.5">
                      <li className="flex justify-between border-b border-slate-200/70 pb-1">
                        <span>หน้า 1 · ภาพรวมระบบ หน้าจอเริ่มต้น และสิทธิ์การใช้งาน (User / Admin)</span>
                        <span className="font-semibold text-[#0A4999]">01</span>
                      </li>
                      <li className="flex justify-between border-b border-slate-200/70 pb-1">
                        <span>หน้า 2 · แผนที่ GIS ตัวกรอง DMA/ทีมช่าง สัญลักษณ์หมุด และการนำทาง</span>
                        <span className="font-semibold text-[#0A4999]">02</span>
                      </li>
                      <li className="flex justify-between border-b border-slate-200/70 pb-1">
                        <span>หน้า 3 · เข้าสู่ระบบ Admin ปักหมุดจุดรั่วใหม่ และการแก้ไขในโหมด User</span>
                        <span className="font-semibold text-[#0A4999]">03</span>
                      </li>
                      <li className="flex justify-between border-b border-slate-200/70 pb-1">
                        <span>หน้า 4 · การถ่ายภาพหน้างานจากกล้องมือถือ และแดชบอร์ดสรุปผล KPI</span>
                        <span className="font-semibold text-[#0A4999]">04</span>
                      </li>
                      <li className="flex justify-between border-b border-slate-200/70 pb-1">
                        <span>หน้า 5 · ตารางรายการ DMA ตัวกรองช่วงเดือน-ปี และการส่งออก Excel / PDF</span>
                        <span className="font-semibold text-[#0A4999]">05</span>
                      </li>
                      <li className="flex justify-between">
                        <span>หน้า 6 · ระบบซิงค์ Real-time, Google Drive/Sheets และติดตั้งแอป PWA</span>
                        <span className="font-semibold text-[#0A4999]">06</span>
                      </li>
                    </ul>
                  </div>

                  <div className="col-span-5 rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-2">
                    <h2 className="text-sm font-bold text-[#0A4999]">
                      ความสามารถหลักของระบบ
                    </h2>
                    <div className="space-y-1.5 text-[11px] text-slate-700">
                      <div className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                        <span>แสดงพิกัดจุดรั่วบนแผนที่ดาวเทียม/ถนน/ไฮบริด 4 รูปแบบ พร้อม Street View</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Camera className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>ถ่ายภาพก่อนซ่อม-หลังซ่อมจากมือถือ บีบอัดอัตโนมัติและสำรองขึ้น Drive</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <RefreshCw className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                        <span>ซิงค์ข้อมูล Real-time ทันทีทุกเครื่องที่เปิดเว็บอยู่ และซิงค์ Google Sheets</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                        <span>ออกรายงานสรุปผู้บริหาร Excel (.xlsx) และ PDF (.pdf) แยกเขตและช่วงเวลา</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Section 2: Landing Screen Wireframe Illustration */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      1. หน้าจอเริ่มต้น (Landing Screen) และองค์ประกอบสำคัญ
                    </h2>
                    <span className="text-[10.5px] px-2 py-0.5 rounded bg-sky-100 text-[#0A4999] font-semibold">
                      ภาพประกอบส่วนที่ 1
                    </span>
                  </div>

                  {/* Mockup of Landing Page */}
                  <div className="rounded-xl border border-slate-300 bg-[#EFF6FF] overflow-hidden shadow-xs">
                    {/* Mock Header */}
                    <div className="bg-[#0A4DA2] text-white px-3.5 py-2 flex items-center justify-between text-[10px]">
                      <div className="flex items-center gap-2 font-bold">
                        <span className="w-5 h-5 rounded bg-white text-[#0A4DA2] flex items-center justify-center text-[9px] font-bold">
                          กปภ
                        </span>
                        <span>รายการจุดแตกรั่ว กปภ.สาขากำแพงเพชร</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-white/15 flex items-center gap-1">
                          <CalloutBadge num="1" color="bg-amber-400 text-slate-950" />
                          ติดตั้ง / ทางลัด
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/15 flex items-center gap-1">
                          <CalloutBadge num="2" color="bg-amber-400 text-slate-950" />
                          กลางวัน/กลางคืน
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/20 font-semibold flex items-center gap-1">
                          <CalloutBadge num="3" color="bg-emerald-400 text-slate-950" />
                          เข้าสู่ระบบ Admin
                        </span>
                      </div>
                    </div>

                    {/* Mock Hero */}
                    <div className="p-4 grid grid-cols-12 gap-4 items-center">
                      <div className="col-span-4 bg-white rounded-xl border border-sky-200 p-3 text-center relative">
                        <div className="w-16 h-16 mx-auto rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center">
                          <img
                            src={APP_LOGO_SRC}
                            alt="ตัวอย่างโลโก้"
                            className="w-12 h-12 object-contain"
                          />
                        </div>
                        <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-50 border border-slate-200 text-[9px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          กำลังติดตาม X จุด · วิกฤต Y
                        </div>
                        <div className="absolute -top-2 -right-2">
                          <CalloutBadge num="4" />
                        </div>
                      </div>

                      <div className="col-span-8 space-y-2">
                        <div className="text-[11px] font-bold text-[#0A4DA2]">
                          ระบบแผนที่บันทึกและติดตามจุดแตกรั่วท่อประปาหน้างาน
                        </div>
                        <p className="text-[10px] text-slate-600">
                          ปักหมุดพิกัด GPS แยกระดับความเร่งด่วน ระบุชนิด/ขนาดท่อ และถ่ายภาพจากมือถือ
                        </p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A4DA2] text-white text-[10px] font-semibold">
                            <CalloutBadge num="5" color="bg-white text-[#0A4DA2]" />
                            เข้าสู่หน้าจอหลัก
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-800 text-[10px] font-semibold">
                            <CalloutBadge num="6" color="bg-amber-500 text-white" />
                            แจ้ง / ปักหมุดจุดรั่วทันที
                          </span>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-100 border border-sky-300 text-[#0A4DA2] text-[10px] font-semibold">
                            <CalloutBadge num="7" color="bg-sky-700 text-white" />
                            คู่มือการใช้งาน (PDF)
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Callout explanations */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10.5px] text-slate-700">
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="1" color="bg-amber-400 text-slate-950" />
                      <span><strong>ติดตั้ง / ทางลัด:</strong> ติดตั้งเว็บเป็นแอป PWA บนมือถือและคอมพิวเตอร์</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="2" color="bg-amber-400 text-slate-950" />
                      <span><strong>โหมดกลางวัน / กลางคืน:</strong> สลับธีมแสงสว่างให้เหมาะกับงานภาคสนาม</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="3" color="bg-emerald-400 text-slate-950" />
                      <span><strong>เข้าสู่ระบบ Admin:</strong> ล็อกอินเพื่อปักหมุดใหม่ จัดการตารางและรายงาน</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="4" />
                      <span><strong>สถานะ Real-time:</strong> แสดงจำนวนจุดรั่วทั้งหมดและจุดวิกฤตปัจจุบัน</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="5" />
                      <span><strong>เข้าสู่หน้าจอหลัก:</strong> เปิดแผนที่และแดชบอร์ดติดตามจุดรั่วทั้งหมด</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <CalloutBadge num="6" color="bg-amber-500 text-white" />
                      <span><strong>ปักหมุดจุดรั่วทันที:</strong> ทางลัดปักหมุดจุดใหม่ (ต้องล็อกอิน Admin ก่อน)</span>
                    </div>
                  </div>
                </div>

                {/* Section 3: Permission Matrix */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <h2 className="text-sm font-bold text-slate-900">
                    2. ตารางเปรียบเทียบสิทธิ์การใช้งาน (ผู้ใช้งานทั่วไป User กับ ผู้ดูแลระบบ Admin)
                  </h2>
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800">
                        <th className="text-left p-2 border border-slate-200 w-[44%]">
                          ความสามารถ / เมนูในระบบ
                        </th>
                        <th className="text-center p-2 border border-slate-200 w-[28%] bg-sky-50 text-[#0A4999]">
                          ผู้ใช้งานทั่วไป (User)
                        </th>
                        <th className="text-center p-2 border border-slate-200 w-[28%] bg-emerald-50 text-emerald-800">
                          ผู้ดูแลระบบ (Admin)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-slate-700">
                      <tr>
                        <td className="p-2 border border-slate-200">
                          ดูแผนที่, ค้นหาสถานที่, กรองเขต DMA และทีมช่างซ่อม A–Z
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ ใช้งานได้
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ ใช้งานได้
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200">
                          แก้ไข <strong>ชนิดท่อ, ขนาดท่อ, วิธีแก้ไข/ผลการซ่อม, ภาพถ่ายหน้างาน</strong>
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ แก้ไขได้
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ แก้ไขได้ทั้งหมด
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200">
                          ปักหมุดแจ้งจุดรั่วใหม่ / แก้ไขพิกัด / ลากหมุด / ลบรายการ
                        </td>
                        <td className="p-2 border border-slate-200 text-center text-amber-700">
                          🔒 ต้องเข้าสู่ระบบ Admin
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ ใช้งานได้เต็มรูปแบบ
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200">
                          แก้ไข DMA, NO, วันที่, ระดับความเร่งด่วน, ทีมช่างซ่อม A–Z
                        </td>
                        <td className="p-2 border border-slate-200 text-center text-slate-500">
                          ดูได้อย่างเดียว (Read-Only)
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ แก้ไขได้ทั้งหมด
                        </td>
                      </tr>
                      <tr>
                        <td className="p-2 border border-slate-200">
                          ตารางรายการ DMA, ส่งออก Excel/PDF, ซิงค์ Drive / Sheets
                        </td>
                        <td className="p-2 border border-slate-200 text-center text-slate-500">
                          ซ่อนสำหรับ Admin เท่านั้น
                        </td>
                        <td className="p-2 border border-slate-200 text-center font-semibold text-emerald-700">
                          ✓ ใช้งานได้เต็มรูปแบบ
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <ManualPageFooter page={1} total={totalPages} />
            </div>

            {/* ==================== PAGE 2: GIS MAP & FILTERS & NAVIGATION ==================== */}
            <div
              data-manual-page="2"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-[#0A4999] uppercase tracking-wider">
                      ส่วนที่ 2 · ระบบแผนที่สารสนเทศภูมิศาสตร์ (GIS MAP)
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      การใช้งานแผนที่จุดแตกรั่ว ตัวกรองข้อมูล และการนำทางหน้างาน
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                    Leaflet + Esri Satellite/Hybrid
                  </span>
                </div>

                {/* Map Workspace Diagram */}
                <div className="rounded-xl border border-slate-300 bg-slate-50 p-3.5 space-y-2.5">
                  {/* Top Toolbar Mock */}
                  <div className="bg-white rounded-lg border border-slate-200 p-2.5 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 text-slate-600 flex-1 min-w-[160px]">
                        <CalloutBadge num="1" />
                        <Search className="w-3 h-3 text-slate-400" />
                        <span>ค้นหาถนน ซอย หรือพิกัด Lat, Lng...</span>
                      </div>
                      <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium">
                        <CalloutBadge num="2" color="bg-emerald-600 text-white" />
                        <span>ทุก DMA (01-20) ▾</span>
                      </div>
                      <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium">
                        <CalloutBadge num="3" color="bg-indigo-600 text-white" />
                        <span>ทุกทีมช่าง (A-Z) ▾</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
                      <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-slate-50">
                        <CalloutBadge num="4" color="bg-sky-600 text-white" />
                        <Layers className="w-3 h-3 text-slate-500" />
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">แผนที่</span>
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">ดาวเทียม</span>
                        <span className="px-1.5 py-0.5 rounded bg-[#0A4DA2] text-white font-semibold">ไฮบริด</span>
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">ภูมิประเทศ</span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white">
                        <CalloutBadge num="5" color="bg-amber-500 text-white" />
                        <LocateFixed className="w-3 h-3 text-sky-600" /> ตำแหน่งฉัน
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white">
                        ดูทั้งหมด
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white">
                        <Maximize2 className="w-3 h-3" /> ขยายแผนที่
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white">
                        <Navigation className="w-3 h-3 text-emerald-600" /> Street View
                      </span>
                    </div>
                  </div>

                  {/* Mock Map Canvas + Selected Card */}
                  <div className="relative h-[280px] rounded-lg border border-slate-300 bg-gradient-to-br from-[#DCEFD8] via-[#E8F4E5] to-[#CDE4F5] overflow-hidden p-3">
                    {/* Stylized roads */}
                    <div className="absolute inset-0 opacity-45 pointer-events-none">
                      <div className="absolute top-12 left-0 right-0 h-2 bg-amber-200 rotate-[6deg]" />
                      <div className="absolute top-0 bottom-0 left-1/3 w-2 bg-white -rotate-[12deg]" />
                      <div className="absolute top-36 left-0 right-0 h-1.5 bg-white -rotate-[4deg]" />
                    </div>

                    {/* Sample Pins */}
                    <div className="absolute top-12 left-16 flex flex-col items-center">
                      <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[9px] font-bold shadow">
                        ! วิกฤต
                      </span>
                      <span className="text-[9px] font-semibold bg-white/90 px-1 rounded mt-0.5">
                        DMA-04 · #1
                      </span>
                    </div>

                    <div className="absolute top-28 left-56 flex flex-col items-center">
                      <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[9px] font-bold shadow">
                        2 ปานกลาง
                      </span>
                      <span className="text-[9px] font-semibold bg-white/90 px-1 rounded mt-0.5">
                        DMA-01 · #2
                      </span>
                    </div>

                    <div className="absolute bottom-14 left-28 flex flex-col items-center">
                      <span className="px-2 py-0.5 rounded-full bg-yellow-400 text-slate-950 text-[9px] font-bold shadow">
                        1 ต่ำ
                      </span>
                    </div>

                    <div className="absolute bottom-12 left-72 flex flex-col items-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold shadow">
                        ✓ ซ่อมแล้วเสร็จ
                      </span>
                    </div>

                    {/* Selected Pin Detail Card Mock (Right Side) */}
                    <div className="absolute top-3 right-3 w-[250px] bg-white rounded-xl border border-slate-300 shadow-lg p-3 space-y-2 text-[10px]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-bold text-slate-900">
                          <CalloutBadge num="6" color="bg-rose-600 text-white" />
                          <span>DMA-04 · #1</span>
                          <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[9px]">
                            วิกฤต (น้ำพุ่งแรง)
                          </span>
                        </div>
                        <X className="w-3.5 h-3.5 text-slate-400" />
                      </div>
                      <div className="h-16 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 text-[9.5px]">
                        [ ภาพถ่ายหน้างานจุดแตกรั่ว · กดขยายเพื่อดูเต็มจอ ]
                      </div>
                      <div className="text-[9.5px] text-slate-600 space-y-0.5">
                        <div className="font-semibold text-slate-800">
                          ท่อ: PVC - 100 มม. · ทีมช่างซ่อม A
                        </div>
                        <div className="font-mono text-[9px]">
                          16.26993, 99.68863
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <span className="py-1 px-2 rounded-lg bg-sky-600 text-white font-semibold text-center flex items-center justify-center gap-1">
                          <Pencil className="w-3 h-3" /> แก้ไข / เพิ่มภาพ
                        </span>
                        <span className="py-1 px-2 rounded-lg border border-slate-300 bg-slate-50 text-slate-800 font-medium text-center flex items-center justify-center gap-1">
                          <Navigation className="w-3 h-3 text-emerald-600" /> นำทาง GPS
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Callout Breakdown */}
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="rounded-xl border border-slate-200 p-3 space-y-1.5 bg-white">
                    <h3 className="font-bold text-[#0A4999] text-xs">
                      คำอธิบายแถบเครื่องมือแผนที่ (หมายเลข 1–6)
                    </h3>
                    <p>
                      <CalloutBadge num="1" /> <strong>ช่องค้นหาอัจฉริยะ:</strong> พิมพ์ชื่อถนน ซอย สถานที่ หรือวางค่าพิกัด <code>Lat, Lng</code> เพื่อเลื่อนแผนที่ไปยังจุดหมายทันที
                    </p>
                    <p>
                      <CalloutBadge num="2" color="bg-emerald-600 text-white" /> <strong>ตัวกรองเขต DMA:</strong> เลือกดูเฉพาะเขต DMA-01 ถึง DMA-20 หรือเลือก "ทุก DMA"
                    </p>
                    <p>
                      <CalloutBadge num="3" color="bg-indigo-600 text-white" /> <strong>ตัวกรองทีมช่าง A–Z:</strong> คัดกรองจุดรับผิดชอบเฉพาะทีมช่างซ่อม A ถึง Z
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3 space-y-1.5 bg-white">
                    <h3 className="font-bold text-[#0A4999] text-xs">
                      โหมดแผนที่และการ์ดรายละเอียดหมุด
                    </h3>
                    <p>
                      <CalloutBadge num="4" color="bg-sky-600 text-white" /> <strong>ชั้นข้อมูล 4 แบบ:</strong> แผนที่ถนน, ภาพถ่ายดาวเทียม, ไฮบริด (ดาวเทียม+ชื่อถนน), และภูมิประเทศ
                    </p>
                    <p>
                      <CalloutBadge num="5" color="bg-amber-500 text-white" /> <strong>GPS / ขยาย / Street View:</strong> จับพิกัดปัจจุบัน, ขยายแผนที่เต็มหน้าจอ, หรือเปิดมุมมองถนนจริง Street View
                    </p>
                    <p>
                      <CalloutBadge num="6" color="bg-rose-600 text-white" /> <strong>การ์ดรายละเอียดหมุด:</strong> กดที่หมุดเพื่อดูข้อมูล กด <em>แก้ไข / เพิ่มภาพ</em> หรือ <em>นำทาง Google Maps</em>
                    </p>
                  </div>
                </div>

                {/* Pin Legend */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
                  <h3 className="text-xs font-bold text-slate-900">
                    ความหมายของสีและสัญลักษณ์หมุดจุดแตกรั่วบนแผนที่
                  </h3>
                  <div className="grid grid-cols-4 gap-2.5 text-[10.5px]">
                    <div className="rounded-lg bg-white border border-yellow-300 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-yellow-800">
                        <span className="w-3.5 h-3.5 rounded-full bg-yellow-400 inline-block" />
                        ระดับต่ำ (1)
                      </div>
                      <p className="text-slate-600 mt-1 text-[10px]">
                        น้ำซึมเล็กน้อย ยังไม่กระทบแรงดันน้ำหลัก
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-orange-300 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-orange-800">
                        <span className="w-3.5 h-3.5 rounded-full bg-orange-500 inline-block" />
                        ระดับปานกลาง (2)
                      </div>
                      <p className="text-slate-600 mt-1 text-[10px]">
                        มีน้ำซึมขังบนผิวดิน ควรวางแผนเข้าซ่อม
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-red-300 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-red-700">
                        <span className="w-3.5 h-3.5 rounded-full bg-red-600 inline-block" />
                        วิกฤต (!)
                      </div>
                      <p className="text-slate-600 mt-1 text-[10px]">
                        น้ำพุ่งแรง ท่อเมนแตก ต้องเข้าซ่อมเร่งด่วน
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-emerald-300 p-2.5">
                      <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                        <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 inline-block" />
                        ซ่อมแล้วเสร็จ (✓)
                      </div>
                      <p className="text-slate-600 mt-1 text-[10px]">
                        ดำเนินการซ่อมเสร็จสมบูรณ์และบันทึกผลแล้ว
                      </p>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-600 pt-0.5">
                    * <strong>หมายเหตุสำหรับ Admin:</strong> สามารถคลิกค้างแล้ว <strong>ลากหมุด (Drag & Drop)</strong> บนแผนที่เพื่อย้ายตำแหน่งพิกัดจริง และกดยืนยันบันทึกได้ทันที
                  </p>
                </div>
              </div>

              <ManualPageFooter page={2} total={totalPages} />
            </div>

            {/* ==================== PAGE 3: ADMIN LOGIN, PIN NEW, & USER EDIT ==================== */}
            <div
              data-manual-page="3"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-[#0A4999] uppercase tracking-wider">
                      ส่วนที่ 3 · การเข้าสู่ระบบ Admin, การปักหมุดแจ้งจุดรั่ว และโหมดผู้ใช้งานทั่วไป
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      ขั้นตอนการลงจุดแตกรั่วใหม่ (Admin) และการอัปเดตงานซ่อม (User)
                    </h2>
                  </div>
                </div>

                {/* Admin Login & 4-Step Pinning */}
                <div className="grid grid-cols-12 gap-4 items-stretch">
                  <div className="col-span-5 rounded-xl border border-slate-200 p-3.5 bg-slate-50/70 space-y-2.5">
                    <h3 className="text-xs font-bold text-[#0A4999] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      การเข้าสู่ระบบ Admin (บน Desktop)
                    </h3>
                    {/* Mock Login Modal */}
                    <div className="rounded-xl border border-slate-300 bg-white shadow-xs overflow-hidden text-[10px]">
                      <div className="bg-[#0A4DA2] text-white px-3 py-2 flex items-center gap-2 font-bold">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        เข้าสู่ระบบ Admin
                      </div>
                      <div className="p-3 space-y-2">
                        <div>
                          <div className="text-[9.5px] font-semibold text-slate-600 mb-0.5">
                            ชื่อผู้ใช้ (Username)
                          </div>
                          <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-50 font-mono">
                            admin
                          </div>
                        </div>
                        <div>
                          <div className="text-[9.5px] font-semibold text-slate-600 mb-0.5">
                            รหัสผ่าน (Password)
                          </div>
                          <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-50 font-mono">
                            ••••••
                          </div>
                        </div>
                        <div className="flex justify-end gap-1.5 pt-1">
                          <span className="px-2.5 py-1 rounded border border-slate-300 text-slate-600">
                            ยกเลิก
                          </span>
                          <span className="px-3 py-1 rounded bg-[#0A4DA2] text-white font-semibold">
                            เข้าสู่ระบบ
                          </span>
                        </div>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-600 leading-relaxed">
                      เมื่อกด <strong>ปักหมุดแจ้งจุดรั่ว</strong> โดยยังไม่ล็อกอิน ระบบจะเปิดหน้าต่างนี้ให้อัตโนมัติ เมื่อล็อกอินผ่านแล้วจะพาไปปักหมุดได้ทันที
                    </p>
                  </div>

                  <div className="col-span-7 rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Crosshair className="w-4 h-4 text-sky-600" />
                      ขั้นตอนปักหมุดแจ้งจุดแตกรั่วใหม่ (4 ขั้นตอนง่าย ๆ)
                    </h3>
                    <div className="space-y-2 text-[10.5px]">
                      <div className="flex items-start gap-2.5 p-2 rounded-lg bg-sky-50/70 border border-sky-200">
                        <CalloutBadge num="1" />
                        <div>
                          <div className="font-bold text-slate-900">
                            กดปุ่ม "ปักหมุดแจ้งจุดรั่ว" หรือ "ลงจุดรั่วท่อประปาใหม่"
                          </div>
                          <div className="text-slate-600">
                            แผนที่จะเข้าสู่โหมดเลือกพิกัด พร้อมแถบข้อความด้านล่าง "คลิกบนแผนที่เพื่อปักหมุดตำแหน่งท่อประปารั่ว"
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 p-2 rounded-lg bg-sky-50/70 border border-sky-200">
                        <CalloutBadge num="2" />
                        <div>
                          <div className="font-bold text-slate-900">
                            จิ้มตำแหน่งบนแผนที่ หรือกด "ใช้ GPS ปัจจุบัน"
                          </div>
                          <div className="text-slate-600">
                            ระบบดึงค่า Latitude / Longitude อัตโนมัติ และเปิดหน้าต่างกรอกรายละเอียดด้านขวา
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 p-2 rounded-lg bg-sky-50/70 border border-sky-200">
                        <CalloutBadge num="3" />
                        <div>
                          <div className="font-bold text-slate-900">
                            เลือกเขต DMA (รัน NO. อัตโนมัติ) และระบุรายละเอียดท่อ
                          </div>
                          <div className="text-slate-600">
                            ระบุสถานที่/จุดสังเกต, ชนิดท่อ, ขนาดท่อ, ระดับความเร่งด่วน และทีมช่างซ่อม A–Z (บังคับเลือกทีมช่างเมื่อเลือก "ซ่อมแล้วเสร็จ")
                          </div>
                        </div>
                      </div>
                      <div className="flex items-start gap-2.5 p-2 rounded-lg bg-emerald-50/70 border border-emerald-200">
                        <CalloutBadge num="4" color="bg-emerald-600 text-white" />
                        <div>
                          <div className="font-bold text-slate-900">
                            แนบภาพถ่ายหน้างาน แล้วกด "บันทึกรายการจุดแตกรั่ว"
                          </div>
                          <div className="text-slate-600">
                            ข้อมูลและหมุดจะอัปเดตทันทีในหน้าแผนที่ ตาราง DMA และทุกเครื่องที่เปิดระบบพร้อมกัน
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Drawer Form Illustration comparing Admin vs Guest User */}
                <div className="rounded-xl border border-slate-300 p-4 space-y-3 bg-slate-50/60">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-bold text-slate-900">
                      ภาพจำลองหน้าต่างแก้ไขรายการ (เปรียบเทียบสิทธิ์ User กับ Admin)
                    </h3>
                    <div className="flex items-center gap-2 text-[9.5px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                        <Lock className="w-3 h-3" /> สีเทา = เฉพาะ Admin แก้ไขได้
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-100 text-[#0A4999] border border-sky-300 font-semibold">
                        <Pencil className="w-3 h-3" /> กรอบฟ้า = User แก้ไขได้
                      </span>
                    </div>
                  </div>

                  {/* Mock LeakDrawer */}
                  <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-3 text-[10px]">
                    <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>
                        <strong>โหมดผู้ใช้งานทั่วไป:</strong> สามารถแก้ไขได้เฉพาะ <strong>ชนิดท่อ</strong>, <strong>ขนาดท่อ</strong>, <strong>วิธีแก้ไข / ผลการซ่อมแซม</strong> และ <strong>ภาพถ่ายหน้างาน</strong> เท่านั้น
                      </span>
                    </div>

                    {/* Locked fields row */}
                    <div className="grid grid-cols-3 gap-2.5 opacity-80">
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          DMA <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 font-mono">
                          DMA-04
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          NO <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 font-mono">
                          1
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          วันที่ <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 font-mono">
                          2026-11-27
                        </div>
                      </div>
                    </div>

                    {/* Locked Location + Lat/Lng */}
                    <div className="grid grid-cols-3 gap-2.5 opacity-80">
                      <div className="col-span-1">
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          สถานที่ / จุดสังเกต <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 truncate">
                          ซอยเทศบาล 9
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          Latitude <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 font-mono">
                          16.269930
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          Longitude <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100 font-mono">
                          99.688630
                        </div>
                      </div>
                    </div>

                    {/* Editable by User: Pipe Type & Size */}
                    <div className="grid grid-cols-2 gap-3 p-2.5 rounded-lg bg-sky-50/70 border-2 border-sky-400">
                      <div>
                        <div className="font-bold text-[#0A4999] mb-1 flex items-center justify-between">
                          <span>ชนิดท่อ (User แก้ไขได้)</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-600 text-white">
                            เปิดให้แก้ไข
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-sky-300 bg-white font-semibold">
                          PB / PVC / HDPE / SP / AC / GS / DI ▾
                        </div>
                      </div>
                      <div>
                        <div className="font-bold text-[#0A4999] mb-1 flex items-center justify-between">
                          <span>ขนาดท่อ (User แก้ไขได้)</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-600 text-white">
                            เปิดให้แก้ไข
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-sky-300 bg-white font-semibold">
                          20 มม. · 25 มม. · ... · 300 มม. ▾
                        </div>
                      </div>
                    </div>

                    {/* Locked Severity & Technician */}
                    <div className="grid grid-cols-2 gap-2.5 opacity-80">
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          ระดับความเร่งด่วน <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100">
                          ! วิกฤต (น้ำพุ่งแรง) ▾
                        </div>
                      </div>
                      <div>
                        <div className="font-semibold text-slate-700 mb-0.5 flex items-center gap-1">
                          ผู้รับผิดชอบ / ทีมช่าง <Lock className="w-2.5 h-2.5 text-slate-500" />
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-slate-300 bg-slate-100">
                          ทีมช่างซ่อม A ▾
                        </div>
                      </div>
                    </div>

                    {/* Editable Repair Method + Photos */}
                    <div className="p-2.5 rounded-lg bg-sky-50/70 border-2 border-sky-400 space-y-2">
                      <div>
                        <div className="font-bold text-[#0A4999] mb-1 flex items-center justify-between">
                          <span>วิธีแก้ไข / ผลการซ่อมแซม (User แก้ไขได้)</span>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-sky-600 text-white">
                            เปิดให้แก้ไข
                          </span>
                        </div>
                        <div className="px-2.5 py-1.5 rounded border border-sky-300 bg-white text-slate-700">
                          เช่น ปิดประตูน้ำย่อย รัดแคลมป์สแตนเลส เปลี่ยนข้อต่อตรง PB 25 มม.
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-bold text-[#0A4999]">
                          ภาพถ่ายหน้างาน (User ถ่ายภาพ / เพิ่มรูป / ระบุ ก่อนซ่อม-หลังซ่อม ได้)
                        </span>
                        <div className="flex gap-1.5">
                          <span className="px-2 py-1 rounded bg-sky-600 text-white font-semibold flex items-center gap-1">
                            <Camera className="w-3 h-3" /> ถ่ายภาพจากกล้อง
                          </span>
                          <span className="px-2 py-1 rounded bg-white border border-sky-300 text-[#0A4999] font-semibold flex items-center gap-1">
                            <Upload className="w-3 h-3" /> เลือกรูปภาพ
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <ManualPageFooter page={3} total={totalPages} />
            </div>

            {/* ==================== PAGE 4: PHOTOS & DASHBOARD SUMMARY ==================== */}
            <div
              data-manual-page="4"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <div className="text-[10px] font-bold text-[#0A4999] uppercase tracking-wider">
                    ส่วนที่ 4 · การจัดการภาพถ่ายหน้างาน และแดชบอร์ดสรุปข้อมูล (DASHBOARD)
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    การแนบภาพหน้างาน ตรวจสอบภาพขยาย และวิเคราะห์สถิติจุดแตกรั่ว
                  </h2>
                </div>

                {/* Section 5: Photo Workflow */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#0A4999] flex items-center gap-1.5">
                    <Camera className="w-4 h-4" />
                    การถ่ายภาพหน้างานจากมือถือและการจัดการรูปภาพ
                  </h3>

                  <div className="grid grid-cols-3 gap-3 text-[10.5px]">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CalloutBadge num="1" />
                        ถ่ายภาพหรืออัปโหลด
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        กด <strong>ถ่ายภาพจากกล้อง</strong> เพื่อเปิดกล้องมือถือได้ทันที หรือ <strong>เลือกรูปภาพ</strong> (เลือกพร้อมกันหลายรูปได้) ระบบบีบอัดขนาดภาพอัตโนมัติให้โหลดไวและประหยัดพื้นที่
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CalloutBadge num="2" />
                        ระบุสถานะ ก่อน-หลังซ่อม
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        เลือกแท็กสถานะภาพแต่ละใบเป็น <strong>ก่อนซ่อม</strong> หรือ <strong>หลังซ่อม</strong> พร้อมพิมพ์คำอธิบายสั้นๆ ใต้ภาพ และคลิกที่ภาพเพื่อดูแบบขยายเต็มจอ (Lightbox)
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CalloutBadge num="3" color="bg-emerald-600 text-white" />
                        สำรองอัตโนมัติขึ้น Drive
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        เมื่อบันทึกข้อมูล ระบบจะอัปโหลดรูปขึ้นโฟลเดอร์ Google Drive อัตโนมัติ (หรือแสดงปุ่ม <strong>เปิดใน Drive</strong> เมื่ออัปโหลดเสร็จสมบูรณ์)
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 6: Dashboard Mockup */}
                <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900">
                      แดชบอร์ดสรุปจำนวนจุดแตกรั่วท่อประปา (หน้าจอหลักฝั่ง Desktop)
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-sky-100 text-[#0A4999] font-semibold">
                      คลิกการ์ดหรือกราฟเพื่อกรองได้ทันที
                    </span>
                  </div>

                  {/* Mock Dashboard Card */}
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5 space-y-3 shadow-xs">
                    {/* Filter row */}
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <span className="w-6 h-6 rounded-lg bg-[#0A4DA2] text-white flex items-center justify-center">
                          💧
                        </span>
                        <span>สรุปจำนวนจุดแตกรั่วท่อประปา</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-1 rounded border border-slate-300 bg-slate-50 text-slate-600">
                          🔍 ค้นหา DMA, NO, ท่อ, ช่าง...
                        </span>
                        <span className="px-2 py-1 rounded border border-slate-300 bg-white font-medium">
                          ทุก DMA ▾
                        </span>
                        <span className="px-2 py-1 rounded border border-slate-300 bg-white font-medium">
                          ทุกทีมช่าง (A-Z) ▾
                        </span>
                      </div>
                    </div>

                    {/* 5 KPI Cards */}
                    <div className="grid grid-cols-5 gap-2 text-[10px]">
                      <div className="rounded-lg border border-slate-200 border-t-[3px] border-t-sky-600 p-2 bg-sky-50/40">
                        <div className="text-slate-600 font-semibold">จุดแตกรั่วทั้งหมด</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">24 จุด</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 border-t-[3px] border-t-yellow-500 p-2 bg-yellow-50/50">
                        <div className="text-slate-700 font-semibold">ต่ำ (ซึมเล็กน้อย)</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">6 จุด</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 border-t-[3px] border-t-orange-500 p-2 bg-orange-50/50">
                        <div className="text-slate-700 font-semibold">ปานกลาง</div>
                        <div className="text-base font-bold text-slate-900 mt-0.5">8 จุด</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 border-t-[3px] border-t-red-600 p-2 bg-red-50/50">
                        <div className="text-slate-700 font-semibold">วิกฤต (น้ำพุ่ง)</div>
                        <div className="text-base font-bold text-red-700 mt-0.5">4 จุด</div>
                      </div>
                      <div className="rounded-lg border border-slate-200 border-t-[3px] border-t-emerald-600 p-2 bg-emerald-50/50">
                        <div className="text-slate-700 font-semibold">ซ่อมแล้วเสร็จ</div>
                        <div className="text-base font-bold text-emerald-700 mt-0.5">6 จุด</div>
                      </div>
                    </div>

                    {/* 3 Analytics Cards */}
                    <div className="grid grid-cols-3 gap-2.5 text-[10px]">
                      <div className="rounded-lg border border-slate-200 p-2.5 space-y-2">
                        <div className="font-bold text-slate-800 flex items-center justify-between">
                          <span>สัดส่วนจุดรั่วตามเขต DMA</span>
                          <span className="text-[8.5px] px-1.5 py-0.5 rounded bg-slate-100">
                            DMA | ความเร่งด่วน
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          {/* Mini SVG Donut */}
                          <svg viewBox="0 0 64 64" className="w-16 h-16 shrink-0">
                            <circle cx="32" cy="32" r="22" fill="none" stroke="#0EA5E9" strokeWidth="10" strokeDasharray="55 140" />
                            <circle cx="32" cy="32" r="22" fill="none" stroke="#F97316" strokeWidth="10" strokeDasharray="40 140" strokeDashoffset="-55" />
                            <circle cx="32" cy="32" r="22" fill="none" stroke="#16A34A" strokeWidth="10" strokeDasharray="45 140" strokeDashoffset="-95" />
                            <text x="32" y="35" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0F172A">
                              100%
                            </text>
                          </svg>
                          <div className="space-y-1 text-[9.5px] text-slate-600">
                            <div>● DMA-04 (38%)</div>
                            <div>● DMA-01 (29%)</div>
                            <div>● DMA-08 (33%)</div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 p-2.5 space-y-2">
                        <div className="font-bold text-slate-800">
                          จำแนกตามชนิดท่อ และขนาดท่อ
                        </div>
                        <div className="space-y-1.5 text-[9.5px]">
                          <div>
                            <div className="flex justify-between">
                              <span>ท่อ PVC</span>
                              <span className="font-semibold">58%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-0.5">
                              <div className="h-full bg-sky-600 w-[58%]" />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between">
                              <span>ท่อ PB / HDPE</span>
                              <span className="font-semibold">29%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-0.5">
                              <div className="h-full bg-indigo-500 w-[29%]" />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between">
                              <span>ท่อ SP / AC / GS</span>
                              <span className="font-semibold">13%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden mt-0.5">
                              <div className="h-full bg-amber-500 w-[13%]" />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 p-2.5 space-y-1.5">
                        <div className="font-bold text-slate-800">
                          สรุปตัวกรองและข้อมูลหน้างาน
                        </div>
                        <div className="space-y-1 text-[9.5px] text-slate-600">
                          <div className="flex justify-between">
                            <span>เขต DMA ที่เลือก:</span>
                            <strong className="text-slate-900">ทุก DMA</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>ทีมช่างซ่อม:</span>
                            <strong className="text-slate-900">ทุกทีมช่าง</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>ความคืบหน้าซ่อมเสร็จ:</span>
                            <strong className="text-emerald-700">25%</strong>
                          </div>
                          <div className="pt-1 text-[9px] text-[#0A4999]">
                            ✓ กดที่การ์ด KPI หรือชิ้นส่วนกราฟโดนัท เพื่อกรองจุดบนแผนที่ได้ทันที
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Usage tips for Dashboard */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-3.5 text-[11px] text-slate-700 space-y-1">
                  <div className="font-bold text-[#0A4999]">
                    เคล็ดลับการใช้ตัวกรองให้ค้นหางานซ่อมได้เร็วขึ้น:
                  </div>
                  <p>
                    • แถบตัวกรอง <strong>เขต DMA</strong> และ <strong>ทีมช่างซ่อม A–Z</strong> เชื่อมโยงถึงกันทั้งหน้าแผนที่, หน้าแดชบอร์ด และหน้าตาราง DMA เมื่อเลือกตัวกรองในจุดใดจุดหนึ่ง ระบบจะอัปเดตผลลัพธ์ตรงกันทั้งหมดทันที
                  </p>
                  <p>
                    • กดเลือกแท็บ <strong>ต่ำ / ปานกลาง / วิกฤต / ซ่อมแล้วเสร็จ</strong> หรือคลิกที่การ์ดตัวเลข เพื่อกรองดูจุดเฉพาะระดับความเร่งด่วนบนแผนที่ได้ในคลิกเดียว
                  </p>
                </div>
              </div>

              <ManualPageFooter page={4} total={totalPages} />
            </div>

            {/* ==================== PAGE 5: TABLE VIEW & EXCEL/PDF REPORT ==================== */}
            <div
              data-manual-page="5"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] font-bold text-[#0A4999] uppercase tracking-wider">
                      ส่วนที่ 5 · ตารางรายการจุดแตกรั่ว DMA และการส่งออกรายงาน (สำหรับ Admin)
                    </div>
                    <h2 className="text-lg font-bold text-slate-900">
                      การคัดกรองตารางตามช่วงเดือน-ปี ทีมช่าง และออกรายงาน Excel / PDF
                    </h2>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                    Admin Mode Only
                  </span>
                </div>

                {/* Section 7: Table View Wireframe */}
                <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Table2 className="w-4 h-4 text-[#0A4999]" />
                      หน้าจอตารางรายการจุดแตกรั่วแยกตามเขต DMA
                    </h3>
                    <span className="text-[10px] text-slate-500">
                      เข้าผ่านเมนูด้านบน "ตารางรายการ DMA"
                    </span>
                  </div>

                  {/* Mock Table Toolbar */}
                  <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[9.5px]">
                      <div className="font-bold text-slate-900 text-[11px]">
                        ตารางรายการจุดแตกรั่วแยกตามเขต DMA
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-1">
                          <FileSpreadsheet className="w-3 h-3" /> รายงาน Excel / PDF
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-semibold flex items-center gap-1">
                          <Plus className="w-3 h-3" /> เพิ่มรายการ
                        </span>
                      </div>
                    </div>

                    {/* Filter Bar */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] pt-1 border-t border-slate-100">
                      <span className="px-2 py-1 rounded border border-slate-300 bg-slate-50 text-slate-700 flex items-center gap-1">
                        <Filter className="w-3 h-3 text-sky-600" /> DMA: ทั้งหมด ▾
                      </span>
                      <span className="px-2 py-1 rounded border border-slate-300 bg-slate-50 text-slate-700 flex items-center gap-1">
                        <Users className="w-3 h-3 text-indigo-600" /> ทีมช่าง: ทั้งหมด (A-Z) ▾
                      </span>
                      <span className="px-2 py-1 rounded border border-sky-300 bg-sky-50 text-[#0A4999] font-semibold flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> เดือน-ปี ตั้งแต่ [พ.ย. 2569 ▾] ถึง [ธ.ค. 2569 ▾]
                      </span>
                      <span className="px-2 py-1 rounded border border-slate-300 bg-white text-slate-600">
                        รีเซ็ต
                      </span>
                    </div>

                    {/* Sample Table Rows */}
                    <table className="w-full text-[9.5px] border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700">
                          <th className="p-1.5 border border-slate-200 text-left">DMA / NO</th>
                          <th className="p-1.5 border border-slate-200 text-left">วันที่</th>
                          <th className="p-1.5 border border-slate-200 text-left">สถานที่ / พิกัด</th>
                          <th className="p-1.5 border border-slate-200 text-left">ชนิด / ขนาด</th>
                          <th className="p-1.5 border border-slate-200 text-left">ทีมช่าง</th>
                          <th className="p-1.5 border border-slate-200 text-left">ความเร่งด่วน</th>
                          <th className="p-1.5 border border-slate-200 text-center">จัดการ</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="p-1.5 border border-slate-200 font-mono font-bold">DMA-04 · #1</td>
                          <td className="p-1.5 border border-slate-200 font-mono">2026-11-27</td>
                          <td className="p-1.5 border border-slate-200">ซ.เทศบาล 9 (16.2699, 99.6886)</td>
                          <td className="p-1.5 border border-slate-200">PVC · 100 มม.</td>
                          <td className="p-1.5 border border-slate-200">ทีมช่างซ่อม A</td>
                          <td className="p-1.5 border border-slate-200 text-red-700 font-semibold">วิกฤต</td>
                          <td className="p-1.5 border border-slate-200 text-center text-sky-700">
                            📍 ดู · ✏️ แก้ไข · 🗑️ ลบ
                          </td>
                        </tr>
                        <tr className="bg-slate-50/60">
                          <td className="p-1.5 border border-slate-200 font-mono font-bold">DMA-01 · #2</td>
                          <td className="p-1.5 border border-slate-200 font-mono">2026-11-28</td>
                          <td className="p-1.5 border border-slate-200">ถ.พหลโยธิน (16.4810, 99.5210)</td>
                          <td className="p-1.5 border border-slate-200">PB · 25 มม.</td>
                          <td className="p-1.5 border border-slate-200">ทีมช่างซ่อม B</td>
                          <td className="p-1.5 border border-slate-200 text-emerald-700 font-semibold">ซ่อมแล้วเสร็จ</td>
                          <td className="p-1.5 border border-slate-200 text-center text-sky-700">
                            📍 ดู · ✏️ แก้ไข · 🗑️ ลบ
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="text-[10.5px] text-slate-700">
                    • <strong>ตัวกรองช่วงเวลา เดือน-ปี (ตั้งแต่ ... ถึง ...):</strong> ใช้คัดกรองข้อมูลประจำเดือนหรือไตรมาส เช่น เลือกตั้งแต่ <em>ม.ค. 2569</em> ถึง <em>มี.ค. 2569</em> และเมื่อกดปุ่ม <strong>รายงาน Excel / PDF</strong> ค่าตัวกรองทั้งหมด (DMA, ทีมช่าง, ช่วงเดือน-ปี) จะถูกส่งต่อไปยังหน้ารายงานทันที
                  </p>
                </div>

                {/* Section 8: Report Export Modal */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#0A4999] flex items-center gap-1.5">
                    <FileText className="w-4 h-4" />
                    การส่งออกรายงานสรุปผู้บริหาร Excel (.xlsx) และ PDF (.pdf)
                  </h3>

                  <div className="grid grid-cols-2 gap-3 text-[10.5px]">
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-1.5">
                      <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4" />
                        1. ไฟล์ Excel (.xlsx) แบ่ง 3 แผ่นงานอัตโนมัติ
                      </div>
                      <ul className="text-slate-700 space-y-1 pl-3 list-disc">
                        <li><strong>ชีตที่ 1: สรุปจำนวนจุดแตกรั่ว</strong> (รวมยอดแยกความเร่งด่วน + เปอร์เซ็นต์เสร็จสิ้น)</li>
                        <li><strong>ชีตที่ 2: สรุปรายเขต DMA</strong> (ตารางเปรียบเทียบผลงานแต่ละเขต DMA)</li>
                        <li><strong>ชีตที่ 3: รายการจุดแตกรั่ว</strong> (ข้อมูลครบทุกคอลัมน์ พร้อมลิงก์รูปภาพ Google Drive)</li>
                      </ul>
                    </div>

                    <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3 space-y-1.5">
                      <div className="font-bold text-rose-800 flex items-center gap-1.5">
                        <FileText className="w-4 h-4" />
                        2. ไฟล์นำเสนอ PDF (.pdf) ขนาด A4 พร้อมพรีวิว
                      </div>
                      <ul className="text-slate-700 space-y-1 pl-3 list-disc">
                        <li><strong>หน้าปกสรุปผู้บริหาร:</strong> แสดง KPI, แถบความคืบหน้า, กราฟโดนัท และสรุปรายเขต</li>
                        <li><strong>หน้ารายละเอียดต่อจากหน้าปก:</strong> ตารางรายการจุดแตกรั่วแบ่งหน้าอัตโนมัติพร้อมรูปถ่ายหน้างานขนาดย่อ</li>
                        <li>สามารถปรับตัวกรอง DMA, ทีมช่าง และเดือน-ปี ก่อนกดดาวน์โหลดได้ในหน้าพรีวิว</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              <ManualPageFooter page={5} total={totalPages} />
            </div>

            {/* ==================== PAGE 6: REAL-TIME SYNC, APPS SCRIPT, PWA & THEME ==================== */}
            <div
              data-manual-page="6"
              className="w-[794px] min-h-[1100px] bg-white border border-slate-200 shadow-md p-8 flex flex-col justify-between text-slate-900"
            >
              <div className="space-y-4">
                <div className="border-b border-slate-200 pb-3">
                  <div className="text-[10px] font-bold text-[#0A4999] uppercase tracking-wider">
                    ส่วนที่ 6 · ระบบซิงค์ Real-time, Google Drive / Sheets และการใช้งานแบบแอปมือถือ (PWA)
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    การอัปเดตข้อมูลทันทีทุกหน้าจอ การเชื่อมต่อ Google Apps Script และการติดตั้งแอป
                  </h2>
                </div>

                {/* Section 9: Real-time + Google Apps Script */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/60">
                  <h3 className="text-xs font-bold text-[#0A4999] flex items-center gap-1.5">
                    <RefreshCw className="w-4 h-4" />
                    การอัปเดตข้อมูลแบบ Real-time ทันที และ Google Apps Script อัตโนมัติ
                  </h3>

                  {/* Visual Flow Diagram */}
                  <div className="grid grid-cols-3 gap-3 items-center text-[10px]">
                    <div className="rounded-xl bg-white border border-sky-200 p-3 text-center space-y-1 shadow-xs">
                      <Smartphone className="w-6 h-6 text-sky-600 mx-auto" />
                      <div className="font-bold text-slate-900">1. บันทึกจากหน้างาน</div>
                      <p className="text-slate-600">
                        User หรือ Admin กดบันทึก/แก้ไขจุดรั่วหรืออัปโหลดภาพถ่าย
                      </p>
                    </div>
                    <div className="rounded-xl bg-gradient-to-br from-[#0A4999] to-[#1673D6] text-white p-3 text-center space-y-1 shadow-xs">
                      <RefreshCw className="w-6 h-6 text-sky-200 mx-auto" />
                      <div className="font-bold">2. กระจายผลทันที Real-time</div>
                      <p className="text-sky-100">
                        ส่งสัญญาณ SSE &amp; Broadcast ให้หน้าจอแผนที่และตารางทุกเครื่องอัปเดตอัตโนมัติ
                      </p>
                    </div>
                    <div className="rounded-xl bg-white border border-emerald-300 p-3 text-center space-y-1 shadow-xs">
                      <CloudUpload className="w-6 h-6 text-emerald-600 mx-auto" />
                      <div className="font-bold text-slate-900">3. สำรองขึ้น Google Sheet &amp; Drive</div>
                      <p className="text-slate-600">
                        Apps Script บันทึกตารางลง Sheet และเก็บภาพเข้าโฟลเดอร์ Drive อัตโนมัติ
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-[10.5px] pt-1">
                    <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <HardDrive className="w-3.5 h-3.5 text-emerald-600" />
                        ปุ่มทางลัดในแถบด้านบน (สำหรับ Admin)
                      </div>
                      <p className="text-slate-600">
                        • กด <strong>Drive รูปภาพ</strong> เพื่อเปิดดูโฟลเดอร์รวมรูปถ่ายหน้างาน<br />
                        • กด <strong>Sheet: ...</strong> เพื่อเปิด Google Sheets ฐานข้อมูลหลัก<br />
                        • กด <strong>Apps Script อัตโนมัติ</strong> เพื่อตรวจสอบสถานะหรือสั่งซิงค์ทันที
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                        ข้อดีของการซิงค์ Real-time
                      </div>
                      <p className="text-slate-600">
                        • ทีมช่างหน้างานบันทึกผลการซ่อมและภาพถ่ายแล้ว ศูนย์ควบคุมเห็นบนแผนที่ทันทีโดยไม่ต้องกดรีเฟรชหน้าจอ<br />
                        • ลดความซ้ำซ้อนและป้องกันข้อมูลสูญหาย
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 10: PWA Install & Day/Night Theme */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-[#0A4999] flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4" />
                    การติดตั้งทางลัดลงมือถือ / คอมพิวเตอร์ (PWA) และการปรับโหมดกลางวัน-กลางคืน
                  </h3>

                  <div className="grid grid-cols-2 gap-3 text-[10.5px]">
                    <div className="rounded-lg border border-slate-200 p-3 space-y-1.5 bg-slate-50/50">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5 text-[#0A4999]" />
                        วิธีติดตั้งเป็นแอป (ปุ่ม "ติดตั้ง / ทางลัด")
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        • <strong>Android (Chrome):</strong> กดปุ่ม "ติดตั้ง / ทางลัด" แล้วเลือก <em>ติดตั้งแอปทันที</em> ไอคอนแอปจะไปอยู่ที่หน้าโฮม<br />
                        • <strong>iPhone / iPad (Safari):</strong> กดปุ่มแชร์ (Share) แล้วเลือก <em>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</em><br />
                        • <strong>คอมพิวเตอร์ (Chrome/Edge):</strong> กดติดตั้งเพื่อเปิดใช้งานแบบหน้าต่างแอปแยกเฉพาะ
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 p-3 space-y-1.5 bg-slate-50/50">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Sun className="w-3.5 h-3.5 text-amber-500" />
                        <Moon className="w-3.5 h-3.5 text-indigo-600" />
                        โหมดกลางวัน / โหมดกลางคืน
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        • กดปุ่มรูปดวงอาทิตย์ / ดวงจันทร์ที่แถบด้านบนขวาเพื่อเปลี่ยนโหมด<br />
                        • <strong>โหมดกลางวัน:</strong> เหมาะกับการใช้งานกลางแจ้งที่มีแสงแดดจ้า<br />
                        • <strong>โหมดกลางคืน:</strong> ถนอมสายตาเมื่อปฏิบัติงานซ่อมท่อเวลากลางคืน โดยแบบฟอร์มบันทึกข้อมูลยังคงพื้นขาวตัวหนังสือสีดำอ่านชัดเจน
                      </p>
                    </div>
                  </div>
                </div>

                {/* Troubleshooting & Credit */}
                <div className="rounded-xl border border-sky-200 bg-gradient-to-r from-[#EFF6FF] to-[#F8FAFC] p-4 space-y-2">
                  <div className="font-bold text-xs text-[#0A4999] flex items-center gap-1.5">
                    <Wrench className="w-4 h-4" />
                    ข้อแนะนำสำหรับเจ้าหน้าที่ปฏิบัติงานภาคสนาม
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[10.5px] text-slate-700">
                    <div>
                      1. ตรวจสอบให้เปิดสิทธิ์ <strong>ตำแหน่งที่ตั้ง (GPS)</strong> บนเบราว์เซอร์ก่อนกดปุ่ม "ตำแหน่งฉัน" หรือ "ใช้ GPS ปัจจุบัน"
                    </div>
                    <div>
                      2. เมื่อซ่อมเสร็จสมบูรณ์ กรุณาถ่ายภาพหลังซ่อมพร้อมกรอก "วิธีแก้ไข / ผลการซ่อมแซม" เพื่อให้รายงานครบถ้วน
                    </div>
                  </div>
                  <div className="pt-2 mt-2 border-t border-sky-200/80 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-slate-700">
                    <span className="font-semibold text-[#0A4999]">
                      การประปาส่วนภูมิภาค (กปภ.) สาขากำแพงเพชร
                    </span>
                    <span className="text-slate-600 text-right leading-snug">
                      <span className="block">พัฒนาโดย # งานบริการและควบคุมน้ำสูญเสีย · #</span>
                      <span className="block">
                        #นายธวัชชัย ทองไทย หัวหน้างาน 8 # นายสามารถ บุญกัน นายช่างโยธา 6#
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <ManualPageFooter page={6} total={totalPages} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
