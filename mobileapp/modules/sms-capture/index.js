import { requireOptionalNativeModule } from 'expo'

// null when the installed APK was built before this module existed
export default requireOptionalNativeModule('SmsCapture')
