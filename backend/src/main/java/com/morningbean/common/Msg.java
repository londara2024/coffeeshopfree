package com.morningbean.common;

/** Khmer user-facing messages. */
public final class Msg {
    private Msg() {}

    public static final String UNAUTHORIZED = "សូមចូលគណនីម្តងទៀត";
    public static final String FORBIDDEN = "អ្នកមិនមានសិទ្ធិប្រើមុខងារនេះទេ";
    public static final String NOT_FOUND = "រកមិនឃើញទិន្នន័យ";
    public static final String SHOP_NOT_FOUND = "រកមិនឃើញហាងនេះទេ";
    public static final String BACKUP_UNAVAILABLE = "សេវាបម្រុងទុក (db-backup) មិនដំណើរការទេ សូមពិនិត្យ Docker";
    public static final String BACKUP_DELETE_FAILED = "មិនអាចលុបឯកសារបម្រុងទុកបានទេ (សូមចាប់ផ្តើម db-backup ឡើងវិញ)";
    public static final String BACKUP_NOT_FOUND = "រកមិនឃើញឯកសារបម្រុងទុកនេះទេ";
    public static final String SHOP_DELETE_CONFIRM = "សូមវាយឈ្មោះ URL របស់ហាងឱ្យត្រូវ ដើម្បីបញ្ជាក់ការលុប";
    public static final String ORDER_NOT_FOUND = "រកមិនឃើញការកុម្ម៉ង់នេះទេ";
    public static final String ORDER_LOOKUP_REQUIRED = "សូមបញ្ចូលលេខទូរស័ព្ទ ឬលេខកុម្ម៉ង់";
    /** Order history lookup: phone + order number don't match (never says which one is wrong). */
    public static final String ORDER_LOOKUP_NO_MATCH = "រកមិនឃើញការកុម្ម៉ង់ ដែលត្រូវនឹងលេខទូរស័ព្ទ និងលេខកុម្ម៉ង់នេះទេ";
    public static final String PRODUCT_NOT_FOUND = "រកមិនឃើញផលិតផលនេះទេ";
    public static final String CATEGORY_NOT_FOUND = "រកមិនឃើញប្រភេទនេះទេ";
    public static final String PAYMENT_NOT_FOUND = "រកមិនឃើញការបង់ប្រាក់នេះទេ";
    public static final String SHOP_REQUIRED = "សូមបញ្ជាក់ shopId ឬ shopName";
    public static final String SHOP_NAME_MISMATCH = "ឈ្មោះហាងមិនត្រូវនឹង shopId ទេ";
    public static final String SHOP_NAME_AMBIGUOUS = "មានហាងច្រើនដែលមានឈ្មោះនេះ សូមប្រើ shopId";
    public static final String SHOP_CLOSED = "ហាងនេះបានបិទជាបណ្តោះអាសន្ន";
    public static final String VALIDATION = "ព័ត៌មានមិនត្រឹមត្រូវ សូមពិនិត្យម្តងទៀត";
    public static final String CONFLICT = "ទិន្នន័យនេះមានរួចហើយ";
    public static final String INTERNAL = "មានបញ្ហាបច្ចេកទេស សូមព្យាយាមម្តងទៀត";
    public static final String METHOD_NOT_ALLOWED = "មុខងារនេះមិនត្រូវបានគាំទ្រទេ";

    public static final String SHOP_INVALID_CREDENTIALS = "លេខទូរស័ព្ទ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ";
    public static final String ADMIN_INVALID_CREDENTIALS = "អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ";
    public static final String INVALID_CODE = "លេខកូដមិនត្រឹមត្រូវ ឬផុតកំណត់";
    public static final String INVALID_RESET_TOKEN = "តំណកំណត់ពាក្យសម្ងាត់ផុតកំណត់ សូមព្យាយាមម្តងទៀត";

    public static final String REQUIRED = "សូមបំពេញព័ត៌មាននេះ";
    public static final String TOO_LONG = "អក្សរវែងពេក";
    public static final String INVALID_VALUE = "តម្លៃមិនត្រឹមត្រូវ";
    public static final String PHONE_INVALID = "លេខទូរស័ព្ទត្រូវមាន 8 ដល់ 15 ខ្ទង់";
    public static final String PASSWORD_SHORT = "ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួ និងមិនវែងពេក (អក្សរឡាតាំងច្រើនបំផុត 72 តួ)";
    public static final String CURRENT_PASSWORD_WRONG = "ពាក្យសម្ងាត់បច្ចុប្បន្នមិនត្រឹមត្រូវ";
    public static final String ADMIN_PASSWORD_RULE = "ពាក្យសម្ងាត់អ្នកគ្រប់គ្រងត្រូវមានយ៉ាងតិច 10 តួ";
    public static final String ORDER_STATUS_LOCKED = "មិនអាចប្តូរស្ថានភាពការកុម្ម៉ង់នេះបានទេ";
    public static final String ORDER_CANCELLED_PAID = "ការកុម្ម៉ង់ដែលបានបោះបង់ មិនអាចកំណត់ថាបានបង់ប្រាក់ទេ";
    public static final String PASSWORD_SAME = "ពាក្យសម្ងាត់ថ្មីត្រូវខុសពីពាក្យសម្ងាត់ចាស់";
    public static final String FIELD_NOT_ALLOWED = "មិនអនុញ្ញាតឲ្យបញ្ជូនព័ត៌មាននេះទេ";
    public static final String ORDER_TOO_LARGE = "ការកុម្ម៉ង់នេះមានតម្លៃខ្ពស់ពេក សូមបន្ថយចំនួន";
    public static final String SLUG_INVALID = "URL ត្រូវមាន 3 ដល់ 40 តួ (a-z, 0-9, -)";
    public static final String SLUG_RESERVED = "ឈ្មោះ URL នេះមិនអាចប្រើបានទេ";
    public static final String SLUG_TAKEN = "ឈ្មោះ URL នេះមានគេប្រើរួចហើយ";
    public static final String PHONE_TAKEN = "លេខទូរស័ព្ទនេះបានចុះឈ្មោះរួចហើយ";
    public static final String REFERENCE_TAKEN = "លេខយោងនេះត្រូវបានប្រើរួចហើយ";
    public static final String CATEGORY_EXISTS = "ប្រភេទនេះមានរួចហើយ";

    public static final String PRODUCT_UNAVAILABLE = "ផលិតផលនេះមិនមានលក់ទេ";
    public static final String PRODUCT_OUT_OF_STOCK = "ផលិតផលនេះអស់ពីស្តុកហើយ";
    public static final String SIZE_INVALID = "ទំហំនេះមិនមានសម្រាប់ផលិតផលនេះទេ";
    public static final String SUGAR_INVALID = "កម្រិតស្ករមិនត្រឹមត្រូវ (0, 25, 50, 75, 100)";
    public static final String ADDON_INVALID = "ជម្រើសបន្ថែមមិនត្រឹមត្រូវ";
    public static final String ITEMS_COUNT = "ការកុម្ម៉ង់ត្រូវមាន 1 ដល់ 50 មុខ";
    public static final String QUANTITY_RANGE = "ចំនួនត្រូវនៅចន្លោះ 1 ដល់ 99";
    public static final String SIZES_COUNT = "ត្រូវមានតម្លៃយ៉ាងតិច 1 ទំហំ និងច្រើនបំផុត 4";
    public static final String SIZES_DUPLICATE = "ទំហំមិនអាចស្ទួនគ្នាបានទេ";
    public static final String SIZES_DEFAULT = "ត្រូវជ្រើសតម្លៃលំនាំដើមតែមួយ";
    public static final String ADDONS_DUPLICATE = "ជម្រើសបន្ថែមមិនអាចស្ទួនគ្នាបានទេ";
    public static final String PRICE_INVALID = "តម្លៃមិនត្រឹមត្រូវ";

    public static final String FILE_REQUIRED = "សូមជ្រើសរើសរូបភាព";
    public static final String FILE_TYPE = "សូមជ្រើសរើសរូបភាព JPG ឬ PNG";
    public static final String FILE_TOO_LARGE = "ទំហំរូបភាពមិនអាចលើស 2MB";
    public static final String URL_INVALID = "តំណមិនត្រឹមត្រូវ (ត្រូវចាប់ផ្តើមដោយ https:// ឬ http://)";
    public static final String URL_TOO_LONG = "តំណវែងពេក (អតិបរមា 255 តួ)";

    public static final String TELEGRAM_NOT_LINKED = "មិនទាន់បានភ្ជាប់ Telegram នៅឡើយទេ";
    public static final String TELEGRAM_TOKEN_FORMAT = "Bot Token មិនត្រឹមត្រូវ (ឧទាហរណ៍ 123456789:AAH...)";
    public static final String TELEGRAM_TOKEN_INVALID = "Telegram មិនស្គាល់ Bot Token នេះទេ សូមចម្លងពី @BotFather ម្តងទៀត";
    public static final String TELEGRAM_UNREACHABLE = "មិនអាចភ្ជាប់ទៅ Telegram បានទេ សូមព្យាយាមម្តងទៀត";
    public static final String TELEGRAM_BOT_TAKEN = "Bot នេះត្រូវបានប្រើដោយហាងផ្សេងរួចហើយ";
    public static final String TELEGRAM_BOT_NOT_SET = "សូមភ្ជាប់ Telegram Bot របស់ហាងជាមុនសិន";
    public static final String TELEGRAM_LINK_FIRST = "សូមចុច «បើក Bot» ហើយចុច Start ជាមុនសិន";
    public static final String TELEGRAM_START_NOT_FOUND = "មិនទាន់ឃើញការចុច Start ទេ សូមបើក Bot ចុច Start ហើយព្យាយាមម្តងទៀត";
    public static final String TELEGRAM_SEND_FAILED = "ផ្ញើសារទៅ Telegram មិនបានទេ សូមពិនិត្យ Bot ម្តងទៀត";
    public static final String EXPIRY_OUT_OF_RANGE = "ថ្ងៃផុតកំណត់ត្រូវនៅក្នុងរយៈពេល 10 ឆ្នាំ";
    public static final String CANNOT_REOPEN = "មិនអាចបើកហាងវិញបានទេ ព្រោះផុតកំណត់ហើយ";
    public static final String PAYMENT_ALREADY_REVIEWED = "ការបង់ប្រាក់នេះត្រូវបានពិនិត្យរួចហើយ";
    public static final String DATE_INVALID = "កាលបរិច្ឆេទមិនត្រឹមត្រូវ";
    public static final String RATE_LIMITED = "អ្នកបានព្យាយាមញឹកញាប់ពេក សូមរង់ចាំបន្តិច រួចព្យាយាមម្តងទៀត";

    /** Account locked after too many wrong passwords. */
    public static String accountLocked(long minutes) {
        return "បញ្ចូលពាក្យសម្ងាត់ខុសច្រើនដងពេក គណនីត្រូវបានចាក់សោបណ្តោះអាសន្ន សូមព្យាយាមម្តងទៀតក្នុងរយៈពេល " + minutes + " នាទី";
    }
}
