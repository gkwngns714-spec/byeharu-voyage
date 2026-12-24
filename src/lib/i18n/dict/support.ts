import { defineDict } from '../define'

// Support (src/live/ReportProblem.tsx, features/profile/ChangePassword.tsx): report a problem (Account, and the sign-in screen) and the password. English only for now (owner 2026-11-24).
export const supportDict = defineDict({
  en: {
    report: 'Report a problem',
    reportWhat: 'What went wrong?',
    reportName: 'Name (optional)',
    reportEmail: 'Email (for the reply)',
    reportSend: 'Send',
    reportSent: 'Sent. Thank you.',
    // the sign-in screen: there is no email sender, so a forgotten password is a report and the owner resets it by hand
    forgot: 'Forgot your password? Report it below and it will be reset by hand.',
    password: 'Change password',
    passwordNew: 'New password',
    passwordAgain: 'New password again',
    passwordSave: 'Save',
    passwordShort: 'Use 6 characters or more.',
    passwordDiffer: 'The two do not match.',
    passwordSame: 'Use a new password.',
    passwordDone: 'Password changed.',
    // what sign-in, sign-up and the password change answer when refused (store/authError.ts); no connection is `codes.E_TRANSPORT`
    authWrong: 'Wrong email or password.',
    authTaken: 'That email has an account. Sign in.',
    authEmail: 'That email does not look right.',
    authSlow: 'Too many tries. Wait a minute.',
    authFailed: 'That did not work. Try again.',
    authNoServer: 'No server.',
    // 0593: delete the account (live/DeleteAccount.tsx). The typed word's line is `profile.restartConfirm`.
    delete: 'Delete account',
    deleteForever: 'Delete forever',
    deleting: 'Deleting…',
    deleteWarning: 'Your account and your company are deleted: your email and sign-in, your company and its name, ships, cargo, captains, shares and levels. Your coin goes to your capital.',
    deleteWarningBare: 'Your account is deleted: your email and your sign-in.',
    deleteNoUndo: 'This cannot be undone.',
  },  ko: {},
})
