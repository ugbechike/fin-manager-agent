import { z } from 'zod/v3';
// Never admit arbitrary text, even from an authenticated client.
export const Merchant = z.enum([
  'Amazon','Amazon Prime','Apple','Apple Music','Apple TV','Google','Google Play','YouTube Premium',
  'Netflix','Spotify','Disney+','Crave','Paramount+','Hulu','Prime Video','Audible','Adobe','Microsoft',
  'Dropbox','OpenAI','GitHub','iCloud','Walmart','Costco','Target','Best Buy','Home Depot','IKEA',
  'Loblaws','No Frills','Sobeys','Metro','FreshCo','Food Basics','Real Canadian Superstore',
  'Shoppers Drug Mart','Canadian Tire','Dollarama','Whole Foods','Safeway','Instacart',
  'Uber','Uber Eats','Lyft','DoorDash','SkipTheDishes','Airbnb','Air Canada','WestJet','Presto',
  'Starbucks','Tim Hortons',"McDonald's",'Shell','Petro-Canada','Esso','Chevron',
  'Rogers','Bell','Telus','Fido','Koodo','Freedom Mobile','Enbridge','Hydro One','Toronto Hydro',
  'Verizon','AT&T','T-Mobile','PayPal','Shopify','GoodLife Fitness','Planet Fitness',
]);
