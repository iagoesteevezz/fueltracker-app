import { MODELS } from '../data/models';
import { AUTHOR, REPO } from '../lib/footer';
import { html, type SafeHtml } from '../lib/html';
import { ask, ISSUES, mail, out } from './parts';

const LICENSE = 'https://creativecommons.org/licenses/by/4.0/';
const updated = html`<p class="info__date">Last updated: 20 December 2026</p>`;

export const PAGES: Record<string, SafeHtml> = {
  '#/que-es': html`
    <p class="info__lead">FuelTracker shows you what it costs to run your car.</p>
    <p>Each time you refuel, you log the kilometres, the litres and the price. The site works out the rest.</p>
    <h2>What you can do</h2>
    <dl class="info__list">
      <div><dt>Dashboard</dt><dd>What you have spent this month, your real consumption, the cost per 100 km and your full history.</dd></div>
      <div><dt>Stations</dt><dd>Today’s prices in Spain on a map, near you or by province, with your favourites.</dd></div>
      <div><dt>Garage</dt><dd>All your cars, each with its own figures.</dd></div>
    </dl>
    <h2>What it costs</h2>
    <p>Nothing. There are no payments and no ads.</p>
    <h2>Where the prices come from</h2>
    <p>From the public fuel price list of Spain’s Ministry for the Ecological Transition. FuelTracker does not belong to the ministry or to any petrol station.</p>`,

  '#/autor': html`
    <p class="info__lead">FuelTracker was made by ${AUTHOR.name}.</p>
    <p>The code is published on GitHub: you can see how it works inside and what has changed over time.</p>
    <p class="info__actions"><a class="button button--primary" href="${AUTHOR.url}" target="_blank" rel="noopener">GitHub profile</a>
      <a class="button button--quiet" href="${REPO}" target="_blank" rel="noopener">See the code</a></p>
    <p>The 3D cars, the map and the typefaces are other people’s work. They are listed in <a href="#/creditos">Credits</a>.</p>`,

  '#/ayuda': html`
    <h2>Refuels</h2>
    ${ask('How is consumption calculated?', html`<p>Litres refuelled divided by kilometres driven, times one hundred. With 40 litres and 600 km you get 6.67 L/100 km.</p><p>To make it reliable, always fill the tank. If you only add a little, that refuel will show a consumption that is not the real one.</p>`)}
    ${ask('Which kilometres do I log?', html`<p>The ones you have driven since the previous refuel, not the car’s total. The easiest way is to reset the trip meter every time you fill up.</p>`)}
    ${ask('Do I have to enter the price?', html`<p>No. Without a price the consumption is still calculated, but that refuel does not count towards your spending.</p>`)}
    ${ask('I made a mistake. Can I fix it?', html`<p>Yes. In the dashboard history, the pencil edits the refuel and the bin deletes it.</p>`)}
    ${ask('What happens if I delete a car?', html`<p>Its refuels stay on the dashboard, under “No car”.</p>`)}
    <h2>Stations</h2>
    ${ask('Are the prices up to date?', html`<p>They are the ones petrol stations publish through the ministry, and they are checked again every half hour. They may differ from the pump: the station’s own price is the one that counts.</p>`)}
    ${ask('It cannot find my location', html`<p>Allow this site to use your location in your browser and press “Near me” again. You can also choose a province.</p>`)}
    ${ask('Why can’t I see my favourites on another device?', html`<p>Favourites are saved in the browser where you mark them, not in your account.</p>`)}
    <h2>Account</h2>
    ${ask('How do I change my password or email?', html`<p>From <a href="#/cuenta">Account</a>, once you are logged in. It will ask for your current password.</p>`)}
    ${ask('I forgot my password', html`<p>It cannot be recovered yet. If you are still logged in on another device, download your history from <a href="#/cuenta">Account</a>. Changing the password requires the current one.</p>`)}
    ${ask('How do I download or delete my data?', html`<p>In <a href="#/cuenta">Account</a> you can download it, and also delete your account with everything in it.</p>`)}
    <p class="info__after">Still have a question? <a href="#/contacto">Get in touch</a>.</p>`,

  '#/contacto': html`
    <p class="info__lead">Write to ${mail}.</p>
    <p>If something is broken, say what you were doing, what you expected and what happened.</p>
    <h2>On GitHub</h2>
    <p>You can also post bugs and ideas there, with a GitHub account.</p>
    <p class="info__actions"><a class="button button--primary" href="${ISSUES}/new" target="_blank" rel="noopener">Post a message</a>
      <a class="button button--quiet" href="${ISSUES}" target="_blank" rel="noopener">See open ones</a></p>
    <p>Those messages are public: anyone can read them. Do not include your email, your password or any other personal data.</p>
    <p>You do not need to write to change, download or delete your data: do it from <a href="#/cuenta">Account</a>.</p>`,

  '#/privacidad': html`
    <p class="info__lead">What you log is stored so that you can see it. It is not sold or used for advertising.</p>
    ${updated}
    <h2>Who is responsible</h2>
    <p>${AUTHOR.name}, author of FuelTracker. Contact: ${mail}.</p>
    <h2>What is stored</h2>
    <dl class="info__list">
      <div><dt>Account</dt><dd>Name, email, monthly budget, sign-up date and the date of your last password change. The password is stored hashed with bcrypt: nobody can read it, not even the author.</dd></div>
      <div><dt>Cars</dt><dd>Make, model and year.</dd></div>
      <div><dt>Refuels</dt><dd>Date, kilometres, litres, price, consumption and any note you write.</dd></div>
    </dl>
    <p>It is only used to make the site work: it is what is needed to give you the service you ask for when you create an account.</p>
    <h2>Your location</h2>
    <p>Only if you allow it. It is sent to the FuelTracker server to find stations nearby, and it is not saved in your account or in the database.</p>
    <h2>Who else is involved</h2>
    <dl class="info__list">
      <div><dt>Supabase</dt><dd>Hosts the database, in London (United Kingdom). ${out('https://supabase.com/privacy', 'Their policy')}</dd></div>
      <div><dt>Render</dt><dd>Hosts the server, in Frankfurt (Germany). Everything you send goes through it, and it receives your IP address. ${out('https://render.com/privacy', 'Their policy')}</dd></div>
      <div><dt>GitHub</dt><dd>Hosts the pages of the site and receives your IP address when you open them. ${out('https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement', 'Their policy')}</dd></div>
      <div><dt>OpenStreetMap</dt><dd>Serves the map. When you open Stations, your browser requests the images from it, and it receives your IP address and the area you are viewing. ${out('https://osmfoundation.org/wiki/Privacy_Policy', 'Their policy')}</dd></div>
    </dl>
    <p>To prevent abuse, the server counts login attempts from each IP address for a while. That count is not stored in the database.</p>
    <h2>For how long</h2>
    <p>For as long as you have the account. Deleting it also deletes your cars and refuels.</p>
    <h2>Your rights</h2>
    <p>From <a href="#/cuenta">Account</a> you can view, correct, download and delete your data whenever you want. For anything else, write to ${mail}. If you think your rights are not being respected, you can complain to the ${out('https://www.aepd.es', 'Spanish Data Protection Agency')}.</p>`,

  '#/cookies': html`
    <p class="info__lead">FuelTracker uses no cookies, neither its own nor for advertising. It does not track your visits either.</p>
    ${updated}
    <p>That is why there is no notice to accept. What it does do is keep a few pieces of data in your browser, needed to make it work or to remember what you choose.</p>
    <h2>What stays in your browser</h2>
    <dl class="info__list">
      <div><dt>Session</dt><dd>The key that keeps you logged in. It expires after 7 days and is deleted when you log out.</dd></div>
      <div><dt>Preferences</dt><dd>Language, light or dark theme, chosen car, province and fuel.</dd></div>
      <div><dt>Favourites</dt><dd>The stations you mark.</dd></div>
    </dl>
    <h2>How to delete it</h2>
    <p>Log out and clear this site’s data in your browser settings. You will lose your preferences and favourites, not your refuels.</p>`,

  '#/terminos': html`
    <p class="info__lead">Just enough to use FuelTracker without surprises.</p>
    ${updated}
    <h2>The service</h2>
    <p>FuelTracker is a free, personal project. It may change, fail or stop being available. Download your data from time to time from <a href="#/cuenta">Account</a>.</p>
    <h2>Your account</h2>
    <p>Choose a password you do not use anywhere else and do not share it. You are responsible for what is done with your account.</p>
    <h2>Fair use</h2>
    <p>Do not try to get into other people’s accounts, overload the service or use it for anything illegal.</p>
    <h2>Prices and calculations</h2>
    <p>Prices come from the ministry and may not match the ones at the pump. Spending and consumption are based on what you log: they are a guide, not an accounting document.</p>
    <h2>Brands</h2>
    <p>The names and logos of cars and petrol stations belong to their owners. FuelTracker has no connection with them.</p>
    <h2>Your data</h2>
    <p>What you log is yours. <a href="#/privacidad">Privacy</a> explains what is stored and how to delete it.</p>`,

  '#/creditos': html`
    <p class="info__lead">FuelTracker uses other people’s work. Thank you.</p>
    <h2>Cars in the video</h2>
    <p>3D models licensed under ${out(LICENSE, 'CC BY 4.0')}, adapted: paint, lights and materials have been changed, and geometry and textures have been made lighter.</p>
    <dl class="info__list">${MODELS.map(([name, author, url]) => html`<div><dt>${out(url, name)}</dt><dd>${author}</dd></div>`)}</dl>
    <p>The licence covers the models, not the brands. BMW and Porsche are trademarks of their owners and have no connection with this site.</p>
    <h2>Data and map</h2>
    <dl class="info__list">
      <div><dt>Prices</dt><dd>${out('https://geoportalgasolineras.es', 'Geoportal de Hidrocarburos')}, Spanish Ministry for the Ecological Transition.</dd></div>
      <div><dt>Map</dt><dd>© ${out('https://www.openstreetmap.org/copyright', 'OpenStreetMap')} contributors, displayed with ${out('https://leafletjs.com', 'Leaflet')}.</dd></div>
    </dl>
    <h2>Typefaces</h2>
    <p>${out('https://github.com/googlefonts/AntonFont', 'Anton')} and ${out('https://github.com/Element-Type/HostGrotesk', 'Host Grotesk')}, under the SIL Open Font License 1.1.</p>`,
};
