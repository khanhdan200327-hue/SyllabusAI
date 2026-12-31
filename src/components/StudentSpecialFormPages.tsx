import React from 'react';
import type {
  StandardFormTemplate,
  StandardFormValues,
} from '../data/standardTemplates35.ts';
import type { StampAndSignatureConfig } from './OfficialStampSvg.tsx';
import { InternalCircularStamp, STAMP_SIZE_PX } from './InternalCircularStamp.tsx';

export const SV_A4_WIDTH = 794;
export const SV_A4_HEIGHT = 1123;
export const SV_PAGE_GAP = 24;
const FONT_FAMILY = '"Times New Roman", "Liberation Serif", Georgia, serif';
const RULE_COLOR = '#111111';

const RuleLine: React.FC<{ widthPercent?: string; marginTop?: number; marginBottom?: number; center?: boolean }> = ({
  widthPercent = '100%',
  marginTop = 4,
  marginBottom = 4,
  center = true,
}) => (
  <div
    style={{
      width: widthPercent,
      height: '1px',
      backgroundColor: RULE_COLOR,
      marginTop: `${marginTop}px`,
      marginBottom: `${marginBottom}px`,
      ...(center ? { marginLeft: 'auto', marginRight: 'auto' } : {}),
    }}
  />
);

const DottedLineRow: React.FC<{
  label: string;
  value?: string;
  dots?: string;
  lineHeight?: number;
}> = ({
  label,
  value,
  dots = '................................................................',
  lineHeight = 1.75,
}) => {
  const clean = (value ?? '').trim();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: '6px',
        lineHeight,
        textIndent: 0,
        fontSize: '14px',
        wordBreak: 'break-word',
      }}
    >
      <span style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{label}:</span>
      <span style={{ flex: 1, minWidth: 0, whiteSpace: 'pre-wrap' }}>
        {clean || (
          <span style={{ color: '#444444', letterSpacing: '0.02em' }}>{dots}</span>
        )}
      </span>
    </div>
  );
};

export interface StudentConfirmSheetProps {
  template: StandardFormTemplate;
  values: StandardFormValues;
  stampConfig?: StampAndSignatureConfig;
}

/**
 * GXN-SV-01 — GIẤY XÁC NHẬN SINH VIÊN (1 page A4, no middle table, pinned bottom footer).
 * Uses explicit 1px divider divs spaced 4px from text — never CSS text-decoration: underline.
 */
export const StudentConfirmSheet: React.FC<StudentConfirmSheetProps> = ({
  template,
  values,
  stampConfig,
}) => {
  const superiorOrg = (values.superiorOrg || template.customHeader?.leftTop || '[CƠ QUAN CHỦ QUẢN]').trim();
  const orgName = (values.orgName || template.customHeader?.leftMain || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]').trim();
  const docNumber = (values.docNumber || template.docNumberLabel || 'Số: …… /GXN-[VIẾT TẮT]').trim();
  const locationDate = (values.locationDate || template.locationDateDefault || '').trim();
  const effectiveTitle = (values.titleOverride || template.title || 'GIẤY XÁC NHẬN').trim();
  const subtitle = (template.subtitle || orgName).trim();

  const footer1 =
    (values.fields['footerLine1'] || '').trim() ||
    'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG] – [Địa chỉ]';
  const footer2 =
    (values.fields['footerLine2'] || '').trim() ||
    'ĐT: [Số điện thoại] – Website: [Tên miền]';

  const activeStamp = values.stamp;
  const showStamp = Boolean(activeStamp && activeStamp.enabled);

  return (
    <div
      data-a4-page="1"
      style={{
        width: `${SV_A4_WIDTH}px`,
        minHeight: `${SV_A4_HEIGHT}px`,
        padding: '44px 56px 36px 56px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#111111',
        fontFamily: FONT_FAMILY,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        overflow: 'visible',
      }}
    >
      <div style={{ overflow: 'visible' }}>
        {/* 2-column National Header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '5fr 7fr',
            gap: '16px',
            alignItems: 'start',
            marginBottom: '26px',
            overflow: 'visible',
          }}
        >
          <div style={{ textAlign: 'center', overflow: 'visible' }}>
            <div
              data-pdf-header-line="true"
              style={{ fontSize: '12.5px', textTransform: 'uppercase', lineHeight: 1.45 }}
            >
              {superiorOrg}
            </div>
            <div
              data-pdf-header-line="true"
              style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.45 }}
            >
              {orgName}
            </div>
            <RuleLine widthPercent="33%" marginTop={4} marginBottom={6} />
            <div data-pdf-header-line="true" style={{ fontSize: '13px', lineHeight: 1.45 }}>
              {docNumber}
            </div>
          </div>

          <div style={{ textAlign: 'center', overflow: 'visible' }}>
            <div
              data-pdf-header-line="true"
              style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.45 }}
            >
              CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
            </div>
            <div style={{ display: 'inline-block', overflow: 'visible' }}>
              <div
                data-pdf-header-line="true"
                style={{ fontSize: '13.5px', fontWeight: 700, lineHeight: 1.45 }}
              >
                Độc lập - Tự do - Hạnh phúc
              </div>
              <RuleLine widthPercent="100%" marginTop={4} marginBottom={0} />
            </div>
          </div>
        </div>

        {/* Centered Title */}
        <div style={{ textAlign: 'center', marginTop: '14px', marginBottom: '28px' }}>
          <div
            data-pdf-header-line="true"
            style={{ fontSize: '23px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.35 }}
          >
            {effectiveTitle}
          </div>
          <div
            data-pdf-header-line="true"
            style={{ fontSize: '14.5px', fontWeight: 700, textTransform: 'uppercase', marginTop: '6px', lineHeight: 1.4 }}
          >
            {subtitle}
          </div>
          <RuleLine widthPercent="28%" marginTop={4} marginBottom={0} />
        </div>

        {/* Left-aligned body lines (line-height: 1.75, text-indent: 0, NO middle table) */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', textIndent: 0 }}>
          <DottedLineRow
            label="Chứng nhận sinh viên"
            value={values.fields['studentName']}
            dots="..........................................................................."
          />
          <DottedLineRow
            label="MSSV"
            value={values.fields['studentId']}
            dots="............................................................................................."
          />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '24px' }}>
            <DottedLineRow
              label="Sinh ngày"
              value={values.fields['birthDate']}
              dots=".................................."
            />
            <DottedLineRow
              label="tại"
              value={values.fields['birthPlace']}
              dots=".........................................."
            />
          </div>
          <DottedLineRow
            label="Địa chỉ thường trú"
            value={values.fields['address']}
            dots="................................................................................"
          />
          <DottedLineRow
            label="Là sinh viên bậc"
            value={values.fields['studyLevel']}
            dots=".................................................................................."
          />
          <DottedLineRow
            label="Hiện đang học lớp"
            value={values.fields['className']}
            dots="................................................................................"
          />
          <DottedLineRow
            label="Khóa học"
            value={values.fields['cohort']}
            dots=".........................................................................................."
          />
          <DottedLineRow
            label="Mục đích cấp"
            value={values.fields['purpose']}
            dots="......................................................................................"
          />
        </div>

        {/* Right-shifted signature block */}
        <div
          data-pdf-footer="true"
          style={{
            display: 'grid',
            gridTemplateColumns: '5fr 7fr',
            marginTop: '48px',
            breakInside: 'avoid',
            pageBreakInside: 'avoid',
            overflow: 'visible',
          }}
        >
          <div />
          <div style={{ textAlign: 'center', position: 'relative', minHeight: '165px', overflow: 'visible' }}>
            {showStamp && activeStamp && (
              <InternalCircularStamp
                stamp={activeStamp}
                style={{
                  top: `${26 + (activeStamp.offsetY || 0)}px`,
                  left: `calc(50% - ${Math.round(STAMP_SIZE_PX * 0.85)}px + ${activeStamp.offsetX || 0}px)`,
                  zIndex: 2,
                }}
              />
            )}
            <div style={{ position: 'relative', zIndex: 1 }}>
              {locationDate && (
                <div
                  data-pdf-header-line="true"
                  data-pdf-italic-right="true"
                  style={{
                    fontStyle: 'italic',
                    fontSize: '13.5px',
                    marginBottom: '12px',
                    lineHeight: 1.45,
                  }}
                >
                  {locationDate}
                </div>
              )}
              <div style={{ fontWeight: 700, fontSize: '13.5px', textTransform: 'uppercase', lineHeight: 1.4 }}>
                KT. HIỆU TRƯỞNG
              </div>
              <div style={{ fontWeight: 700, fontSize: '13.5px', textTransform: 'uppercase', lineHeight: 1.4 }}>
                PHÓ HIỆU TRƯỞNG
              </div>
              <div
                style={{
                  height: '78px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {stampConfig?.customSignatureDataUrl && (
                  <img
                    src={stampConfig.customSignatureDataUrl}
                    alt="Chữ ký"
                    style={{ maxHeight: '100%', maxWidth: '150px', objectFit: 'contain' }}
                  />
                )}
              </div>
              <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                {values.signerNames[0] || ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-pinned footer */}
      <div style={{ marginTop: 'auto', paddingTop: '24px' }}>
        <RuleLine widthPercent="100%" marginTop={0} marginBottom={8} center={false} />
        <div style={{ textAlign: 'center', fontSize: '11.5px', lineHeight: 1.5, color: '#222222' }}>
          <div>{footer1}</div>
          <div>{footer2}</div>
        </div>
      </div>
    </div>
  );
};

export interface DeferExamSheetProps {
  template: StandardFormTemplate;
  values: StandardFormValues;
  stampConfig?: StampAndSignatureConfig;
  onDropEvidenceFiles?: (files: File[]) => void;
}

/**
 * DHT-SV-01 — ĐƠN HOÃN THI (2 consecutive A4 pages).
 * Page 1: formal deferral request form.
 * Page 2: HƯỚNG DẪN HỒ SƠ HOÃN THI + [Chèn minh chứng tại đây] box showing uploaded images
 *         (also accepts drag-and-drop image files when editing).
 */
export const DeferExamTwoPageSheet: React.FC<DeferExamSheetProps> = ({
  template,
  values,
  stampConfig,
  onDropEvidenceFiles,
}) => {
  const [isDragOverEvidence, setIsDragOverEvidence] = React.useState(false);
  const superiorOrg = (values.superiorOrg || template.customHeader?.leftTop || 'TRƯỜNG ĐẠI HỌC [TÊN TRƯỜNG]').trim();
  const orgName = (values.orgName || template.customHeader?.leftMain || 'HỘI ĐỒNG THI KẾT THÚC HỌC PHẦN').trim();
  const locationDate = (values.locationDate || template.locationDateDefault || '').trim();
  const recipient = (values.recipient || template.recipientDefault || '[Đơn vị khảo thí / đào tạo]').trim();
  const effectiveTitle = (values.titleOverride || template.title || 'ĐƠN HOÃN THI').trim();
  const reasonText = (values.sections['reason'] || '').trim();
  const evidenceText = (values.sections['evidenceList'] || '').trim();
  const evidenceImages = values.evidenceImages || [];

  const activeStamp = values.stamp;
  const showStamp = Boolean(activeStamp && activeStamp.enabled);

  const renderSectionWithLines = (heading: string, text: string, linesCount = 2) => (
    <div style={{ marginTop: '8px' }}>
      <div style={{ fontSize: '14px', fontWeight: 700, lineHeight: 1.55 }}>{heading}</div>
      {text ? (
        <div
          style={{
            fontSize: '13.5px',
            lineHeight: 1.65,
            whiteSpace: 'pre-wrap',
            paddingTop: '2px',
            paddingBottom: '4px',
            minHeight: `${linesCount * 24}px`,
            textAlign: 'justify',
          }}
        >
          {text}
        </div>
      ) : (
        <div>
          {Array.from({ length: linesCount }).map((_, idx) => (
            <div
              key={idx}
              style={{
                height: '24px',
                borderBottom: '1px dotted #555555',
                width: '100%',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: `${SV_PAGE_GAP}px`, backgroundColor: 'transparent' }}>
      {/* PAGE 1 */}
      <div
        data-a4-page="1"
        style={{
          width: `${SV_A4_WIDTH}px`,
          minHeight: `${SV_A4_HEIGHT}px`,
          padding: '44px 56px 40px 56px',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          color: '#111111',
          fontFamily: FONT_FAMILY,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'visible',
        }}
      >
        <div>
          {/* 2-col Header */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '5.5fr 6.5fr',
              gap: '16px',
              alignItems: 'start',
              marginBottom: '22px',
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div
                data-pdf-header-line="true"
                style={{ fontSize: '12.5px', textTransform: 'uppercase', lineHeight: 1.45 }}
              >
                {superiorOrg}
              </div>
              <div
                data-pdf-header-line="true"
                style={{ fontSize: '12.5px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.45 }}
              >
                {orgName}
              </div>
              <RuleLine widthPercent="35%" marginTop={4} marginBottom={0} />
            </div>

            <div style={{ textAlign: 'center' }}>
              <div
                data-pdf-header-line="true"
                style={{ fontSize: '12.5px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.45 }}
              >
                CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
              </div>
              <div style={{ display: 'inline-block' }}>
                <div
                  data-pdf-header-line="true"
                  style={{ fontSize: '13.5px', fontWeight: 700, lineHeight: 1.45 }}
                >
                  Độc lập - Tự do - Hạnh phúc
                </div>
                <RuleLine widthPercent="100%" marginTop={4} marginBottom={0} />
              </div>
            </div>
          </div>

          {/* Title & Recipient */}
          <div style={{ textAlign: 'center', marginTop: '10px', marginBottom: '20px' }}>
            <div
              data-pdf-header-line="true"
              style={{ fontSize: '22px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.35 }}
            >
              {effectiveTitle}
            </div>
            <RuleLine widthPercent="26%" marginTop={4} marginBottom={12} />
            <div style={{ fontSize: '14px', lineHeight: 1.5 }}>
              <strong>Kính gửi:</strong> <span>{recipient}</span>
            </div>
          </div>

          {/* Form fields */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
            <DottedLineRow
              label="Họ và tên"
              value={values.fields['fullName']}
              dots=".........................................................................................."
            />
            <DottedLineRow
              label="Mã số sinh viên"
              value={values.fields['studentId']}
              dots="...................................................................................."
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '20px' }}>
              <DottedLineRow label="Số điện thoại" value={values.fields['phone']} dots="............................." />
              <DottedLineRow label="Email" value={values.fields['email']} dots="......................................." />
            </div>
            <DottedLineRow
              label="Tên học phần"
              value={values.fields['courseName']}
              dots="......................................................................................."
            />
            <DottedLineRow
              label="Mã học phần"
              value={values.fields['courseCode']}
              dots="........................................................................................"
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '20px' }}>
              <DottedLineRow label="Học kỳ" value={values.fields['semester']} dots="...................................." />
              <DottedLineRow label="Năm học" value={values.fields['academicYear']} dots="..................................." />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '20px' }}>
              <DottedLineRow label="Ngày thi" value={values.fields['examDate']} dots="..................................." />
              <DottedLineRow label="Giờ thi" value={values.fields['examTime']} dots="......................................" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '20px' }}>
              <DottedLineRow label="Phòng thi" value={values.fields['examRoom']} dots=".................................." />
              <DottedLineRow label="Lần thi" value={values.fields['examAttempt']} dots="....................................." />
            </div>

            {renderSectionWithLines('Lý do hoãn thi:', reasonText, 2)}
            {renderSectionWithLines('Minh chứng kèm theo:', evidenceText, 2)}

            <div
              style={{
                marginTop: '16px',
                fontSize: '13.5px',
                fontStyle: 'italic',
                lineHeight: 1.65,
                textAlign: 'justify',
              }}
            >
              Em xin cam đoan những thông tin kê khai và minh chứng đính kèm trong đơn là hoàn toàn đúng sự thật. Nếu có sai sót, em xin hoàn toàn chịu trách nhiệm trước Hội đồng thi và Nhà trường.
            </div>
          </div>
        </div>

        {/* Bottom-right signer */}
        <div
          data-pdf-footer="true"
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            marginTop: '28px',
            paddingBottom: '12px',
            breakInside: 'avoid',
            pageBreakInside: 'avoid',
          }}
        >
          <div />
          <div style={{ textAlign: 'center', position: 'relative', minHeight: '140px' }}>
            {showStamp && activeStamp && (
              <InternalCircularStamp
                stamp={activeStamp}
                style={{
                  top: `${20 + (activeStamp.offsetY || 0)}px`,
                  left: `calc(50% - ${Math.round(STAMP_SIZE_PX * 0.85)}px + ${activeStamp.offsetX || 0}px)`,
                  zIndex: 2,
                }}
              />
            )}
            <div style={{ position: 'relative', zIndex: 1 }}>
              {locationDate && (
                <div
                  data-pdf-header-line="true"
                  data-pdf-italic-right="true"
                  style={{ fontStyle: 'italic', fontSize: '13.5px', marginBottom: '8px', lineHeight: 1.45 }}
                >
                  {locationDate}
                </div>
              )}
              <div style={{ fontWeight: 700, fontSize: '13.5px', textTransform: 'uppercase' }}>
                NGƯỜI LÀM ĐƠN
              </div>
              <div style={{ fontStyle: 'italic', fontSize: '12px', color: '#333333' }}>
                (Ký, ghi rõ họ tên)
              </div>
              <div
                style={{
                  height: '68px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {stampConfig?.customSignatureDataUrl && (
                  <img
                    src={stampConfig.customSignatureDataUrl}
                    alt="Chữ ký"
                    style={{ maxHeight: '100%', maxWidth: '140px', objectFit: 'contain' }}
                  />
                )}
              </div>
              <div style={{ fontWeight: 700, fontSize: '13.5px' }}>
                {values.signerNames[0] || ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PAGE 2 */}
      <div
        data-a4-page="2"
        style={{
          width: `${SV_A4_WIDTH}px`,
          minHeight: `${SV_A4_HEIGHT}px`,
          padding: '44px 56px 40px 56px',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff',
          color: '#111111',
          fontFamily: FONT_FAMILY,
          display: 'flex',
          flexDirection: 'column',
          borderTop: '1px dashed #cbd5e1',
          overflow: 'visible',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: '18px' }}>
          <div
            data-pdf-header-line="true"
            style={{ fontSize: '18px', fontWeight: 700, textTransform: 'uppercase', lineHeight: 1.4 }}
          >
            HƯỚNG DẪN HỒ SƠ HOÃN THI
          </div>
          <RuleLine widthPercent="34%" marginTop={4} marginBottom={0} />
        </div>

        <div style={{ fontSize: '13.5px', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '20px' }}>
          <div>
            <strong>1. Tham gia công tác do nhà trường đề cử:</strong> Đính kèm quyết định cử đi công tác, giấy xác nhận của đơn vị chủ trì hoặc văn bản điều động có thời gian trùng lịch thi.
          </div>
          <div>
            <strong>2. Vấn đề sức khỏe có hồ sơ y tế:</strong> Đính kèm giấy khám bệnh, đơn thuốc, giấy nghỉ ốm hoặc giấy ra viện do cơ sở y tế hợp lệ cấp có thời gian khớp ngày thi.
          </div>
          <div>
            <strong>3. Gia đình có tang:</strong> Đính kèm giấy tờ xác nhận theo quy định của địa phương hoặc giấy tờ liên quan thể hiện thời gian phát sinh sự việc trùng lịch thi.
          </div>
        </div>

        {/* Thin-bordered evidence frame (supports drag-and-drop image files) */}
        <div
          onDragOver={(e) => {
            if (!onDropEvidenceFiles) return;
            e.preventDefault();
            e.stopPropagation();
            if (!isDragOverEvidence) setIsDragOverEvidence(true);
          }}
          onDragEnter={(e) => {
            if (!onDropEvidenceFiles) return;
            e.preventDefault();
            e.stopPropagation();
            setIsDragOverEvidence(true);
          }}
          onDragLeave={(e) => {
            if (!onDropEvidenceFiles) return;
            e.preventDefault();
            e.stopPropagation();
            if (e.currentTarget === e.target) setIsDragOverEvidence(false);
          }}
          onDrop={(e) => {
            if (!onDropEvidenceFiles) return;
            e.preventDefault();
            e.stopPropagation();
            setIsDragOverEvidence(false);
            const dropped = Array.from(e.dataTransfer?.files || []);
            if (dropped.length > 0) {
              onDropEvidenceFiles(dropped);
            }
          }}
          style={{
            flex: 1,
            minHeight: '720px',
            border: isDragOverEvidence ? '2px dashed #0d9488' : '1px solid #111111',
            padding: '16px',
            boxSizing: 'border-box',
            backgroundColor: isDragOverEvidence ? '#f0fdfa' : '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: evidenceImages.length === 0 ? 'center' : 'flex-start',
            transition: 'background-color 150ms ease, border-color 150ms ease',
          }}
        >
          {evidenceImages.length === 0 ? (
            <div style={{ textAlign: 'center', color: isDragOverEvidence ? '#0f766e' : '#555555', fontSize: '14px', lineHeight: 1.6 }}>
              <div style={{ fontWeight: 700 }}>
                {isDragOverEvidence ? 'Thả ảnh vào đây để chèn minh chứng' : '[Chèn minh chứng tại đây]'}
              </div>
              <div style={{ fontSize: '12px', fontStyle: 'italic', marginTop: '4px' }}>
                (Kéo thả hoặc tải 1 hoặc nhiều ảnh .png, .jpg, .webp trực tiếp vào khung này hoặc ở cột chỉnh sửa bên trái)
              </div>
            </div>
          ) : (
            <div
              style={{
                width: '100%',
                display: 'grid',
                gridTemplateColumns: evidenceImages.length === 1 ? '1fr' : '1fr 1fr',
                gap: '12px',
                alignItems: 'center',
                justifyItems: 'center',
              }}
            >
              {evidenceImages.map((img, idx) => (
                <div
                  key={img.id}
                  style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name || `Minh chứng ${idx + 1}`}
                    style={{
                      maxWidth: '100%',
                      maxHeight:
                        evidenceImages.length === 1
                          ? '660px'
                          : evidenceImages.length <= 4
                          ? '310px'
                          : '210px',
                      objectFit: 'contain',
                      display: 'block',
                      border: '1px solid #e5e7eb',
                    }}
                  />
                  <div style={{ fontSize: '11px', color: '#444444', textAlign: 'center' }}>
                    Minh chứng {idx + 1}: {img.name}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
