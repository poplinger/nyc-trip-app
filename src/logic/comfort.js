// Comfort tags: at most 3 per place, in a fixed order. Tag = {key, label, tone: good|warn|neutral}.

const tag = (key, label, tone) => ({ key, label, tone });
export const CATEGORY_LABEL = { show: 'Show', art: 'Art', food: 'Food', shop: 'Shop', thrift: 'Thrift', electronics: 'Electronics', hardware: 'Hardware', deco: 'Art Deco', lights: 'Lights', pops: 'Indoor public space', coinstar: 'Coinstar' };
export const CATEGORY_ICON = { show: '🎭', art: '🖼', food: '🍽', shop: '🛍', thrift: '👕', electronics: '🔌', hardware: '🔨', deco: '🏛', lights: '✨', pops: '🌿', coinstar: '🪙' };

function privacyTag(value, isRestroom) {
  if (value === 'full') return tag('privacy', isRestroom ? 'Full privacy' : 'Private restroom', 'good');
  if (value === 'partial') return tag('privacy', isRestroom ? 'Shared room' : 'Shared restroom', 'neutral');
  return tag('privacy', isRestroom ? 'Privacy unknown' : 'Restroom unknown', 'warn');
}

export function comfortTags(item, kind) {
  const out = [];
  if (kind === 'restroom') {
    out.push(privacyTag(item.privacy, true));
    if (item.roomy === 'yes') out.push(tag('size', 'Roomy', 'good'));
    // Third slot for restrooms is access (requirement R2); restrooms have no line-risk field.
    if (item.access === 'public') out.push(tag('access', 'Public', 'good'));
    else if (item.access === 'customers') out.push(tag('access', 'Customers only', 'warn'));
    else if (item.access === 'ask') out.push(tag('access', 'Ask staff', 'neutral'));
  } else if (kind === 'venue') {
    out.push(privacyTag(item.restroomPrivacy, false));
    if (item.seating === 'seated') out.push(tag('seating', 'Seated', 'good'));
    else if (item.seating === 'standing') out.push(tag('seating', 'Standing', 'warn'));
    if (item.roomySeats === 'yes') out.push(tag('size', 'Roomy seats', 'good'));
    else if (item.standingRisk === 'high') out.push(tag('line', 'May stand', 'warn'));
  } else if (kind === 'food') {
    out.push(privacyTag(item.restroomPrivacy, false));
    if (item.seating === 'comfortable') out.push(tag('seating', 'Comfy seats', 'good'));
    else if (item.seating === 'tight') out.push(tag('seating', 'Tight', 'warn'));
    if (item.lineRisk === 'low') out.push(tag('line', 'Short lines', 'good'));
    else if (item.lineRisk === 'high') out.push(tag('line', 'Lines likely', 'warn'));
  }
  else if (kind === 'todo' || kind === 'coin') {
    out.push(tag('category', CATEGORY_LABEL[item.category] || item.category, 'neutral'));
    if (item.area) out.push(tag('area', item.area, 'neutral'));
    if (item.confidence === 'low') out.push(tag('check', 'Check before going', 'warn'));
  }
  return out.slice(0, 3);
}
