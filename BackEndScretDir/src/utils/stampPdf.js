
import fs from "node:fs/promises";
import { PDFDocument, rgb } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import path from "node:path";

const stampImagePath = path.resolve(
    process.cwd(),
    "src/assets/stamp-template.png"
);

const thaiFontPath = path.resolve(
    process.cwd(),
    "src/assets/THSarabunNew Bold.ttf"
);

const thaiMonths = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.",
    "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.",
    "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
];

function toThaiDigits(value) {
    return String(value).replace(/[0-9]/g, (digit) =>
        "๐๑๒๓๔๕๖๗๘๙"[Number(digit)]
    );
}

export function getStampDate(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);

    const get = (type) => parts.find((p) => p.type === type)?.value;

    const day = Number(get("day"));
    const month = Number(get("month"));
    const buddhistYear = Number(get("year")) + 543;
    const hour = get("hour");
    const minute = get("minute");

    return {
        registrationYear: buddhistYear,
        dateText: toThaiDigits(
            `${day} ${thaiMonths[month - 1]} ${String(buddhistYear).slice(-2)}`
        ),
        timeText: toThaiDigits(`${hour}${minute}`)
    };
}

export async function stampPdf({
    inputPath,
    outputPath,
    registrationNumber,
    stampedAt
}) {
    const inputBytes = await fs.readFile(inputPath);
    const pdfDoc = await PDFDocument.load(inputBytes);

    // ลงทะเบียนฟอนต์ภาษาไทย
    pdfDoc.registerFontkit(fontkit);

    const fontBytes = await fs.readFile(thaiFontPath);
    const thaiFont = await pdfDoc.embedFont(fontBytes);

    // โหลดตราประทับพื้นหลังโปร่งใส
    const stampBytes = await fs.readFile(stampImagePath);
    const stampImage = await pdfDoc.embedPng(stampBytes);

    const pages = pdfDoc.getPages();
    if (pages.length === 0) {
        throw new Error("PDF ไม่มีหน้าเอกสาร");
    }

    // ประทับเฉพาะหน้าแรก
    const firstPage = pages[0];
    const { width: pageWidth, height: pageHeight } = firstPage.getSize();

    // ขนาดตราประทับ ประมาณ 154 x 84 จุด
    const stampWidth = 154;
    const stampHeight = stampWidth * (stampImage.height / stampImage.width);

    const marginRight = 28;
    const marginTop = 28;

    const stampX = pageWidth - stampWidth - marginRight;
    const stampY = pageHeight - stampHeight - marginTop;

    firstPage.drawImage(stampImage, {
        x: stampX,
        y: stampY,
        width: stampWidth,
        height: stampHeight
    });

    const { dateText, timeText } = getStampDate(stampedAt);

const textX = stampX + 40;

// เลขรับ — อยู่บรรทัดเดียวกับคำว่าเลขรับ
const stampCenterX = stampX + stampWidth / 2;

// กำหนดตำแหน่งข้อความทั้ง 3 บรรทัด
const stampTexts = [
    {
        text: toThaiDigits(registrationNumber),
        y: stampY + 52,
        size: 15
    },
    {
        text: dateText,
        y: stampY + 37,
        size: 15
    },
    {
        text: timeText,
        y: stampY + 22,
        size: 15
    }
];

// จัดข้อความให้อยู่กึ่งกลางตราประทับ
for (const item of stampTexts) {
    const textWidth = thaiFont.widthOfTextAtSize(
        item.text,
        item.size
    );

    firstPage.drawText(item.text, {
        x: stampCenterX - textWidth / 2,
        y: item.y,
        size: item.size,
        font: thaiFont,
        color: rgb(0.85, 0, 0)
    });
}
    const outputBytes = await pdfDoc.save();
    await fs.writeFile(outputPath, outputBytes);
}
