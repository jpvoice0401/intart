import { beforeGuestbookSave } from './guestbook'
import './guestbook-v2.css'
import { setupPostcardWriting } from './postcard-writing'

beforeGuestbookSave(setupPostcardWriting())
