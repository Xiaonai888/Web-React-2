import { API_BASE_URL, getAuthToken } from '../../config/api'
import { isSameReaderSession } from '../../utils/readerActiveAccount'
import { createAcademyReaderClient } from './shadowAcademyReaderClient.js'
export const sendAcademyReaderMessage=createAcademyReaderClient({baseUrl:API_BASE_URL,getToken:getAuthToken,isSameSession:isSameReaderSession})
