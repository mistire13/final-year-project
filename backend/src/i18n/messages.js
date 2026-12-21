"use strict";

function normalizeLanguage(raw) {
  if (!raw || typeof raw !== "string") return "en";
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === "am" || base === "en") return base;
  return "en";
}

function fillTemplate(template, vars = {}) {
  return String(template).replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) =>
    vars[k] === undefined || vars[k] === null ? "" : String(vars[k]),
  );
}

const MESSAGES = {
  en: {
    ai: {
      disclaimer:
        "General informational guidance only. Not a substitute for professional medical, health, or psychological advice.",
      safetyRedirect:
        "I am an AI Parenting Guide assistant designed for general daycare routines, meal ideas, and age-appropriate activities. I cannot provide medical diagnosis, dosage advice, or healthcare treatments. If your child is experiencing medical symptoms, fever, or illness, please consult a qualified healthcare professional or daycare staff immediately.",
      languagePromptRule: "Respond in warm, simple, everyday English.",
      offlineCounting:
        "Try counting up to five large building blocks with {{name}}{{age}}. Touch one block for each number, then ask how many are in the group. Let your child set the pace and stop when interest fades. Use age-appropriate objects and supervise play.",
      offlineWeather:
        "For changing weather, pack removable layers, a spare outfit and a labelled bag for wet clothes. Check the local forecast and your daycare's clothing guidance before leaving. This guide does not read live weather.",
      offlinePack:
        "For daycare, prepare labelled spare clothes, a water bottle and any supplies requested by your center. Check the daycare's own list and the child's saved care instructions. Ask the office about items you are unsure of.",
      offlineRoutine:
        "For smooth morning routines with {{name}}{{age}}, set out clothes the night before, use visual activity cards, and allow 15 minutes of buffer time before daycare drop-off.",
      offlineAllergyNote:
        " (Allergy Notice: child has recorded allergies to: {{allergies}}. Avoid these ingredients strictly). ",
      offlineMeals:
        "Healthy daycare snack ideas for {{name}}{{age}} include sliced banana with oat porridge, steamed carrots with hummus, or diced apple pieces.{{allergy}}Always ensure snacks align with daycare center food guidelines.",
      offlinePlay:
        "Try reading a picture book together with {{name}}{{age}}. Point to a familiar picture, name it, and let your child turn the pages. Keep it short, follow their interest, and supervise throughout. For building play, choose large blocks rated for your child's age.",
      offlineGeneric:
        "This guide currently has prepared suggestions for counting, play, morning routines and snacks. Choose one of those topics or ask your daycare for help.",
    },
    push: {
      healthUpdate: "Your daycare shared a health update.",
      newMessage: "You have a new message in Ankelba. Tap to read it.",
      billing: "You have a daycare care-fee billing update.",
      announcement: "A new announcement is available.",
      report: "Your child’s daily report is ready to read.",
      checkin: "Your child has arrived at daycare.",
      pickup: "Your child has been picked up from daycare.",
      absent: "An absence was recorded for today.",
      health_record: "Your daycare recorded a health or incident update.",
      alert: "An urgent daycare alert was posted. Open Ankelba to review.",
      event: "A new daycare event was added to the calendar.",
      order: "Your daycare shop order status was updated.",
      care_receipt: "Your care fee payment was confirmed and receipt is ready.",
      invoice: "A new care fee invoice is ready. Open Bills in Ankelba.",
      payment_due: "A care fee payment is due today. Open Bills in Ankelba to pay.",
    },
    email: {
      resetSubject: "Your Ankelba password reset code",
      verifySubject: "Verify your Ankelba email",
      codeText:
        "Your Ankelba verification code is: {{code}}\n\nThis code expires in 10 minutes and can be used once.\nDo not share this code. If you did not request it, ignore this email.",
      legacyResetSubject: "Reset your Ankelba password",
      legacyResetText:
        "Paste this recovery token into the password reset screen in your installed Ankelba app:\n\n{{token}}\n\nIt expires in one hour and can be used once. If you did not request it, ignore this email.",
      passwordChangedSubject: "Your Ankelba password changed",
      passwordChangedText:
        "Your Ankelba password was changed. If this was not you, contact your platform administrator immediately.",
      applicationSubject: "Your Ankelba application",
      applicationText:
        "Your daycare application is {{status}}. Open Ankelba to review its current status.\n{{url}}",
      applicationStatusPending: "pending",
      applicationStatusApproved: "approved",
      applicationStatusRejected: "rejected",
      accountCreatedSubject: "Welcome to Ankelba",
      accountCreatedText:
        "Your Ankelba account is ready. Verify your email to receive daycare updates.\n{{url}}\n\nUse Forgot password to set your password. No password is included in this email.",
      daycarePasswordChangedSubject: "Your Ankelba password changed",
      daycarePasswordChangedText:
        "Your Ankelba password was changed. If this was not you, contact your administrator immediately.",
      recoveryPasswordChangedSubject: "Your Ankelba password was changed",
      recoveryPasswordChangedText:
        "Your account password was changed. Sign in again with your new password. If you did not request this, contact your administrator.",
      recoveryResetLinkText:
        "Use this link to reset your password within 30 minutes: {{url}}\nIf you did not request this, ignore this message.",
      newMessageSubject: "New message in Ankelba",
      newMessageText:
        "You have a new message in Ankelba. Tap to read it. Open Messages in Ankelba to read and reply.",
      announcementSubject: "New daycare announcement",
      announcementText:
        "Your daycare posted an announcement. Open Announcements in Ankelba to read it.",
      alertSubject: "New daycare alert",
      alertText:
        "Your daycare posted an alert. Open Alerts in Ankelba to review it.",
      reportSubject: "Daily report ready",
      reportText:
        "A daily report is ready. Open Reports in Ankelba to review it.",
      checkinSubject: "Child checked in",
      checkinText:
        "A check-in was recorded for your child. Open Attendance in Ankelba to review it.",
      pickupSubject: "Child pickup recorded",
      pickupText:
        "A pickup was recorded for your child. Open Attendance in Ankelba to review it.",
      healthRecordSubject: "New health or incident update",
      healthRecordText:
        "Your daycare recorded a health or incident update. Open Ankelba to review it.",
      invoiceSubject: "New care fee invoice",
      invoiceText:
        "A care fee invoice is ready. Open Bills in Ankelba to review the amount and due date.",
      careReceiptSubject: "Care fee payment recorded",
      careReceiptText:
        "Your daycare recorded a care fee payment. Open Bills in Ankelba to view your receipt.",
      orderSubject: "Shop order update",
      orderText:
        "Your shop order has an update. Open Orders in Ankelba to review its payment and delivery status.",
      preferencesParent: "Open Security in the parent app. {{url}}",
      preferencesFooter: "Email preferences: {{preferences}}",
      billingInAppSubject: "Care fee payment reminder",
      billingInAppText:
        "{{daycareName}}: {{title}} has an outstanding balance of {{balance}} ETB, due {{dueDate}}. Open your bills to review current payments. If you recently paid, contact the daycare to reconcile the receipt.",
      billingDueInAppSubject: "Care fee payment due today",
      billingDueInAppText:
        "{{daycareName}}: {{title}} ({{balance}} ETB) is due today ({{dueDate}}). Open Bills in Ankelba to pay online or submit your bank receipt.",
      billingEmailSubject: "Care fee reminder — {{daycareName}}",
      billingEmailText:
        "{{title}}\nOutstanding balance: {{balance}} ETB\nDue date: {{dueDate}}\nOpen the Ankelba parent app to review your current bills. Contact your daycare if you recently paid.\nYou can disable billing emails in your billing preferences.",
      billingDueEmailText:
        "{{title}} is due today ({{dueDate}}).\nOutstanding balance: {{balance}} ETB\nOpen the Ankelba parent app to pay online or submit your receipt.\nYou can disable billing emails in your billing preferences.",
      subscriptionExpirySubject: "Urgent: Your Ankelba subscription expires in 3 days",
      subscriptionExpiryText:
        "Urgent notice: Your Ankelba subscription for {{daycareName}} ends on {{date}}. Sign in to review your subscription and complete your renewal to avoid service disruption: {{url}}",
      subscriptionOverdueSubject: "Action Required: Your Ankelba subscription is due for renewal",
      subscriptionOverdueText:
        "Alert: Your Ankelba subscription for {{daycareName}} ended on {{date}} and is now past due. Plus tools are paused while essential attendance and pickup remain active. Sign in now to renew: {{url}}",
      subscriptionPaymentResumeSubject: "Resume your Ankelba subscription payment",
      subscriptionPaymentResumeText:
        "Use this link to resume your payment session: {{url}}\n\nIf you did not request this, contact Ankelba support. Do not share the link.",
    },
  },

  am: {
    ai: {
      disclaimer:
        "ይህ ለዕለት ተዕለት የወላጅ ረዳት መረጃ ብቻ ነው። ለህመም ወይም ለጤና ጉዳይ ሁልጊዜ ሐኪም ወይም የጤና ባለሙያ ያማክሩ።",
      safetyRedirect:
        "እኔ ስለ ምግብ፣ ጨዋታ እና የዕለት ልምድ ቀላል ሀሳብ የምሰጥ የአንቀልባ AI ረዳት ነኝ። ስለ ህመም፣ መድሃኒት ወይም ህክምና ምክር መስጠት አልችልም። ልጅዎ ትኩሳት ወይም ህመም ካለበት እባክዎ ወዲያውኑ ሐኪም ወይም የዴይኬሩን አስተማሪዎች ያነጋግሩ።",
      languagePromptRule:
        "Respond strictly in plain, warm, everyday Amharic (ቀላል እና ግልጽ አማርኛ) that any Ethiopian parent immediately understands. Avoid heavy Ge'ez, formal legal phrasing, or complicated vocabulary.",
      offlineCounting:
        "ከ{{name}}{{age}} ጋር እስከ አምስት ትላልቅ መጫወቻ ብሎኮችን በመንካት መቁጠር ይሞክሩ። ልጅዎ በራሱ ፍጥነት ይጫወት፤ ፍላጎቱ ሲቀንስ ያቁሙ እና ሁልጊዜ በአቅራቢያው ሆነው ይከታተሉ።",
      offlineWeather:
        "ለተለዋዋጭ የአየር ሁኔታ የሚለበሱና የሚወልቁ ልብሶችን፣ ተለዋጭ ልብስ እና የእርጥብ ልብስ ከረጢት ያዘጋጁ። ከመውጣትዎ በፊት የዴይኬሩን የአለባበስ መመሪያ ይመልከቱ።",
      offlinePack:
        "ለዴይኬር ስም የተጻፈበት ተለዋጭ ልብስ፣ የውሃ ጠርሙስ እና ዴይኬሩ የጠየቃቸውን እቃዎች ያዘጋጁ። እርግጠኛ ያልሆኑት ነገር ካለ የዴይኬሩን ቢሮ ይጠይቁ።",
      offlineRoutine:
        "ጠዋት ከ{{name}}{{age}} ጋር በሰላም ለመውጣት ልብሶችን ከማታው ያዘጋጁ፤ ከዴይኬር መግቢያ ሰዓት 15 ደቂቃ ቀደም ብለው ቢጀምሩ ጭንቀትን ይቀንሳል።",
      offlineAllergyNote:
        " (ማሳሰቢያ፦ ልጅዎ ለ{{allergies}} አለርጂ ስላለበት እነዚህን በፍጹም አይጠቀሙ።) ",
      offlineMeals:
        "ለ{{name}}{{age}} ጤናማ የመክሰስ ሀሳቦች የሙዝ ቁራጭ ከአጃ ጋር፣ በደንብ የበሰለ ካሮት ወይም የተቆረጠ ፖም ይጨምራሉ።{{allergy}}ሁልጊዜ ከዴይኬሩ የምግብ መመሪያ ጋር መጣጣሙን ያረጋግጡ።",
      offlinePlay:
        "ከ{{name}}{{age}} ጋር የስዕል መጽሐፍ በጋራ ማንበብ ይሞክሩ። ስዕሎቹን እየጠቆሙ ስማቸውን ይንገሩት እና ገጹን እሱ እንዲገለብጥ ይፍቀዱለት። ሁልጊዜ አብረው እየተከታተሉ ይጫወቱ።",
      offlineGeneric:
        "ስለ መቁጠር፣ ጨዋታ፣ የጠዋት ልምድ እና መክሰስ ዝግጁ ሀሳቦች አሉኝ። ከእነዚህ አንዱን ይጠይቁ ወይም የዴይኬሩን አስተማሪዎች ያማክሩ።",
    },
    push: {
      healthUpdate: "ዴይኬሩ ስለ ልጅዎ የጤና መረጃ ልኳል።",
      newMessage: "አዲስ መልዕክት ደርሶዎታል።",
      billing: "የዴይኬር ክፍያ ማሳወቂያ ደርሶዎታል።",
      announcement: "አዲስ ማስታወቂያ ወጥቷል።",
      report: "የዛሬ የልጅዎ ሪፖርት ደርሷል።",
      checkin: "ልጅዎ ወደ ዴይኬር ገብቷል።",
      pickup: "ልጅዎ ከዴይኬር ወጥቷል።",
      absent: "ልጅዎ ዛሬ አለመገኘቱ ተመዝግቧል።",
      health_record: "ዴይኬሩ ስለ ልጅዎ የጤና ወይም የሁኔታ መረጃ መዝግቧል።",
      alert: "ከዴይኬሩ አስቸኳይ ማሳሰቢያ ደርሷል። ለማየት አንቀልባን ይክፈቱ።",
      event: "አዲስ የዴይኬር ዝግጅት በቀን መቁጠሪያ ላይ ተጨምሯል።",
      order: "የሱቅ ትዕዛዝዎ ሁኔታ ተዘምኗል።",
      care_receipt: "የወርሃዊ ክፍያዎ ተረጋግጧል፤ ደረሰኝዎ ዝግጁ ነው።",
      invoice: "አዲስ የወርሃዊ ክፍያ ደረሰኝ ተዘጋጅቷል። በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።",
      payment_due: "የክፍያ ቀን ደርሷል። ለመክፈል በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።",
    },
    email: {
      resetSubject: "የአንቀልባ የይለፍ ቃል መቀየሪያ ኮድ",
      verifySubject: "የአንቀልባ ኢሜይል ማረጋገጫ",
      codeText:
        "የአንቀልባ የማረጋገጫ ኮድዎ፦ {{code}}\n\nይህ ኮድ ለ10 ደቂቃ ብቻ ያገለግላል እና አንድ ጊዜ ብቻ ይሰራል።\nለሌላ ሰው አይስጡ። እርስዎ ካልጠየቁት ይህን ኢሜይል ይተዉት።",
      legacyResetSubject: "የአንቀልባ የይለፍ ቃልዎን ይቀይሩ",
      legacyResetText:
        "ይህንን ኮድ በአንቀልባ መተግበሪያዎ ውስጥ የይለፍ ቃል መቀየሪያ ገጽ ላይ ያስገቡ፦\n\n{{token}}\n\nለ1 ሰዓት ብቻ ያገለግላል። እርስዎ ካልጠየቁት ይህን ኢሜይል ይተዉት።",
      passwordChangedSubject: "የአንቀልባ የይለፍ ቃልዎ ተቀይሯል",
      passwordChangedText:
        "የአንቀልባ የይለፍ ቃልዎ ተቀይሯል። ይህን ያደረጉት እርስዎ ካልሆኑ እባክዎ ወዲያውኑ አስተዳዳሪውን ያነጋግሩ።",
      applicationSubject: "የአንቀልባ የዴይኬር ማመልከቻዎ",
      applicationText:
        "የዴይኬር ማመልከቻዎ ሁኔታ \"{{status}}\" ላይ ነው። ዝርዝሩን ለማየት አንቀልባን ይክፈቱ።\n{{url}}",
      applicationStatusPending: "በመታየት ላይ",
      applicationStatusApproved: "ጸድቋል",
      applicationStatusRejected: "ውድቅ ተደርጓል",
      accountCreatedSubject: "ወደ አንቀልባ እንኳን በደህና መጡ",
      accountCreatedText:
        "የአንቀልባ መለያዎ ተዘጋጅቷል። ከዴይኬሩ የሚላኩ መረጃዎችን ለማግኘት ኢሜይልዎን ያረጋግጡ።\n{{url}}\n\nየይለፍ ቃልዎን ለማዘጋጀት \"የይለፍ ቃል ረሱ?\" የሚለውን ይጠቀሙ። በዚህ ኢሜይል ውስጥ የይለፍ ቃል አልተካተተም።",
      daycarePasswordChangedSubject: "የአንቀልባ የይለፍ ቃልዎ ተቀይሯል",
      daycarePasswordChangedText:
        "የአንቀልባ የይለፍ ቃልዎ ተቀይሯል። ይህን ያደረጉት እርስዎ ካልሆኑ እባክዎ ወዲያውኑ የዴይኬሩን አስተዳዳሪ ያነጋግሩ።",
      recoveryPasswordChangedSubject: "የአንቀልባ የይለፍ ቃልዎ ተቀይሯል",
      recoveryPasswordChangedText:
        "የመለያዎ የይለፍ ቃል ተቀይሯል። በአዲሱ የይለፍ ቃልዎ ደግመው ይግቡ። ይህን ካልጠየቁ እባክዎ አስተዳዳሪውን ያነጋግሩ።",
      recoveryResetLinkText:
        "የይለፍ ቃልዎን በ30 ደቂቃ ውስጥ ለመቀየር ይህን ማስፈንጠሪያ ይጠቀሙ፦ {{url}}\nይህን ካልጠየቁ ይህን መልዕክት ይተዉት።",
      newMessageSubject: "በአንቀልባ አዲስ መልዕክት ደርሶዎታል",
      newMessageText:
        "አዲስ መልዕክት አለዎት። ለማንበብ እና መልስ ለመስጠት በአንቀልባ ውስጥ መልዕክቶችን ይክፈቱ።",
      announcementSubject: "ከዴይኬሩ አዲስ ማስታወቂያ ወጥቷል",
      announcementText:
        "ዴይኬሩ አዲስ ማስታወቂያ አውጥቷል። ለማንበብ በአንቀልባ ውስጥ ማስታወቂያዎችን ይክፈቱ።",
      alertSubject: "ከዴይኬሩ አዲስ ማሳሰቢያ ደርሷል",
      alertText:
        "ዴይኬሩ አዲስ ማሳሰቢያ ልኳል። ለማየት በአንቀልባ ውስጥ ማሳሰቢያዎችን ይክፈቱ።",
      reportSubject: "የዛሬው የዕለት ሪፖርት ዝግጁ ነው",
      reportText:
        "የልጅዎ የዕለት ሪፖርት ተዘጋጅቷል። ለማየት በአንቀልባ ውስጥ ሪፖርቶችን ይክፈቱ።",
      checkinSubject: "ልጅዎ ወደ ዴይኬር ገብቷል",
      checkinText:
        "ልጅዎ ወደ ዴይኬር መግባቱ ተመዝግቧል። ለማየት በአንቀልባ ውስጥ መገኘትን ይክፈቱ።",
      pickupSubject: "ልጅዎ ከዴይኬር ወጥቷል",
      pickupText:
        "ልጅዎ ከዴይኬር መወሰዱ ተመዝግቧል። ለማየት በአንቀልባ ውስጥ መገኘትን ይክፈቱ።",
      healthRecordSubject: "አዲስ የጤና ወይም የሁኔታ መረጃ",
      healthRecordText:
        "ዴይኬሩ ስለ ልጅዎ የጤና ወይም የሁኔታ መረጃ መዝግቧል። ለማየት አንቀልባን ይክፈቱ።",
      invoiceSubject: "አዲስ የክፍያ ደረሰኝ ተዘጋጅቷል",
      invoiceText:
        "አዲስ የክፍያ መጠየቂያ ደርሶዎታል። መጠኑንና የመክፈያ ቀኑን ለማየት በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።",
      careReceiptSubject: "የወርሃዊ ክፍያዎ ተመዝግቧል",
      careReceiptText:
        "ዴይኬሩ የክፍያ መረጃዎን መዝግቧል። ደረሰኙን ለማየት በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።",
      orderSubject: "የሱቅ ትዕዛዝዎ ሁኔታ ተዘምኗል",
      orderText:
        "የሱቅ ትዕዛዝዎ ላይ አዲስ መረጃ አለ። የክፍያና የማድረስ ሁኔታውን ለማየት በአንቀልባ ውስጥ ትዕዛዞችን ይክፈቱ።",
      preferencesParent: "በወላጅ መተግበሪያ ውስጥ \"ደህንነት\" ክፍልን ይክፈቱ። {{url}}",
      preferencesFooter: "የኢሜይል ምርጫዎች፦ {{preferences}}",
      billingInAppSubject: "የዴይኬር ክፍያ ማስታወሻ",
      billingInAppText:
        "{{daycareName}}፦ ለ\"{{title}}\" የሚከፈል {{balance}} ብር ቀሪ ክፍያ አለ፤ የመጨረሻ ቀኑ {{dueDate}} ነው። ክፍያዎችን ለማየት የክፍያ ገጽዎን ይክፈቱ። በቅርቡ ከፍለው ከሆነ ደረሰኙ እንዲረጋገጥ ዴይኬሩን ያነጋግሩ።",
      billingDueInAppSubject: "የክፍያ ቀን ዛሬ ደርሷል",
      billingDueInAppText:
        "{{daycareName}}፦ ለ\"{{title}}\" ({{balance}} ብር) የመክፈያ ቀን ዛሬ ({{dueDate}}) ነው። በመስመር ላይ ለመክፈል ወይም ደረሰኝ ለማስገባት በአንቀልባ ውስጥ ክፍያዎችን ይክፈቱ።",
      billingEmailSubject: "የክፍያ ማስታወሻ — {{daycareName}}",
      billingEmailText:
        "{{title}}\nቀሪ ክፍያ፦ {{balance}} ብር\nየመክፈያ ቀን፦ {{dueDate}}\nክፍያዎችዎን ለማየት የአንቀልባ ወላጅ መተግበሪያን ይክፈቱ። በቅርቡ ከፍለው ከሆነ ዴይኬሩን ያነጋግሩ።\nየክፍያ ኢሜይል ማስታወሻዎችን በምርጫዎ ውስጥ ማጥፋት ይችላሉ።",
      billingDueEmailText:
        "{{title}} የመክፈያ ቀን ዛሬ ({{dueDate}}) ነው።\nቀሪ ክፍያ፦ {{balance}} ብር\nበመስመር ላይ ለመክፈል ወይም ደረሰኝ ለማስገባት የአንቀልባ ወላጅ መተግበሪያን ይክፈቱ።\nየክፍያ ኢሜይል ማስታወሻዎችን በምርጫዎ ውስጥ ማጥፋት ይችላሉ።",
      subscriptionExpirySubject: "አስቸኳይ፦ የአንቀልባ የደንበኝነት ጊዜዎ በ3 ቀናት ውስጥ ያበቃል",
      subscriptionExpiryText:
        "አስቸኳይ ማሳሰቢያ፦ ለ\"{{daycareName}}\" የተመዘገበው የአንቀልባ የደንበኝነት ጊዜ በ{{date}} ያበቃል። አገልግሎቱ እንዳይቋረጥ እባክዎ ገብተው የደንበኝነት እድሳትዎን ያጠናቅቁ፦ {{url}}",
      subscriptionOverdueSubject: "ማሳሰቢያ፦ የአንቀልባ የደንበኝነት ጊዜዎ አብቅቷል (እድሳት ያስፈልጋል)",
      subscriptionOverdueText:
        "አስቸኳይ ማሳሰቢያ፦ ለ\"{{daycareName}}\" የተመዘገበው የአንቀልባ የደንበኝነት ጊዜ በ{{date}} አብቅቷል። የPlus አገልግሎቶች እስኪታደስ ቆመዋል (የልጆች መግቢያና መውጫ አሁንም ይሰራል)። ለማደስ አሁን ይግቡ፦ {{url}}",
      subscriptionPaymentResumeSubject: "የአንቀልባ የደንበኝነት ክፍያዎን ይቀጥሉ",
      subscriptionPaymentResumeText:
        "የክፍያ ሂደትዎን ለመቀጠል ይህን ማስፈንጠሪያ ይጠቀሙ፦ {{url}}\n\nይህን ካልጠየቁ የአንቀልባ ድጋፍን ያነጋግሩ። ይህን ማስፈንጠሪያ ለሌላ ሰው አያጋሩ።",
    },
  },
};

function getMessages(lang) {
  return MESSAGES[normalizeLanguage(lang)] || MESSAGES.en;
}

module.exports = {
  MESSAGES,
  normalizeLanguage,
  fillTemplate,
  getMessages,
};

