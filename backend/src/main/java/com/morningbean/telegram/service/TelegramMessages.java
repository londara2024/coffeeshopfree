package com.morningbean.telegram.service;

import com.morningbean.common.AppTime;
import com.morningbean.domain.CustomerOrder;
import com.morningbean.domain.OrderItem;
import com.morningbean.domain.OrderItemAddon;
import com.morningbean.domain.OrderType;
import com.morningbean.domain.PaymentMethod;
import com.morningbean.domain.Size;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.stream.Collectors;

/** Khmer message texts sent by the bot. */
public final class TelegramMessages {
    private TelegramMessages() {}

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public static String usd(BigDecimal v) {
        return "$" + (v == null ? BigDecimal.ZERO : v).setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    public static String khr(long v) {
        return new DecimalFormat("#,##0", DecimalFormatSymbols.getInstance(Locale.US)).format(v) + "៛";
    }

    public static String sizeLabel(Size s) {
        return switch (s) {
            case S -> "តូច (S)";
            case M -> "កណ្តាល (M)";
            case L -> "ធំ (L)";
            case ONE -> "";
        };
    }

    public static String orderType(OrderType t) {
        return t == OrderType.DINE_IN ? "ញ៉ាំនៅហាង" : "ខ្ចប់យកទៅ";
    }

    public static String payment(PaymentMethod m) {
        return m == PaymentMethod.CASH ? "សាច់ប្រាក់" : "KHQR";
    }

    public static String newOrder(CustomerOrder o, String shopName) {
        StringBuilder sb = new StringBuilder();
        sb.append("🔔 ការកុម្ម៉ង់ថ្មី #").append(o.getOrderNo()).append('\n');
        sb.append(shopName).append(" · ")
                .append(TIME.format(o.getCreatedAt().atZone(AppTime.ZONE))).append('\n');
        sb.append("──────────\n");
        for (OrderItem i : o.getItems()) {
            sb.append("• ").append(i.getProductName());
            String size = sizeLabel(i.getSize());
            if (!size.isEmpty()) sb.append(" ").append(size);
            sb.append(" x").append(i.getQuantity()).append('\n');
            if (i.getSugarLevel() != null) {
                sb.append("   ស្ករ ").append(i.getSugarLevel()).append("%\n");
            }
            if (!i.getAddons().isEmpty()) {
                sb.append("   បន្ថែម: ")
                        .append(i.getAddons().stream().map(OrderItemAddon::getAddonName).collect(Collectors.joining(", ")))
                        .append('\n');
            }
            if (i.getNote() != null && !i.getNote().isBlank()) {
                sb.append("   ចំណាំ: ").append(i.getNote()).append('\n');
            }
            sb.append("   ").append(usd(i.getLineTotalUsd())).append(" · ").append(khr(i.getLineTotalKhr())).append('\n');
        }
        sb.append("──────────\n");
        sb.append("សរុប: ").append(usd(o.getTotalUsd())).append(" · ").append(khr(o.getTotalKhr())).append('\n');
        sb.append("អតិថិជន: ");
        if (o.getCustomerName() != null && !o.getCustomerName().isBlank()) {
            sb.append(o.getCustomerName()).append(" · ");
        }
        sb.append(o.getCustomerPhone()).append('\n');
        sb.append("ប្រភេទ: ").append(orderType(o.getOrderType())).append('\n');
        sb.append("ការទូទាត់: ").append(payment(o.getPaymentMethod()));
        return sb.toString();
    }

    public static String passwordResetCode(String code) {
        return "🔐 លេខកូដកំណត់ពាក្យសម្ងាត់ថ្មីរបស់អ្នកគឺ: " + code
                + "\nលេខកូដនេះមានសុពលភាព ១០ នាទី។ កុំចែករំលែកលេខកូដនេះជាមួយអ្នកដទៃ។";
    }

    public static String linked(String shopName) {
        return "✅ បានភ្ជាប់ Telegram ជាមួយហាង " + shopName
                + " រួចរាល់។ អ្នកនឹងទទួលបានការកុម្ម៉ង់ថ្មីនៅទីនេះ។";
    }

    public static String linkInvalid() {
        return "⚠️ តំណភ្ជាប់មិនត្រឹមត្រូវ ឬផុតកំណត់។ សូមចុច \"ភ្ជាប់ Telegram\" ក្នុងការកំណត់ហាងម្តងទៀត។";
    }

    public static String welcome() {
        return "សួស្តី! សូមភ្ជាប់គណនីតាមរយៈប៊ូតុង \"ភ្ជាប់ Telegram\" ក្នុងទំព័រការកំណត់របស់ហាង។";
    }

    public static String test(String shopName) {
        return "✅ សារសាកល្បងពី Morning Bean សម្រាប់ហាង " + shopName + "។ Telegram ដំណើរការធម្មតា!";
    }
}
