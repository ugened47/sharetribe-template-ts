import isArray from 'lodash/isArray';
import reduce from 'lodash/reduce';
import { sanitizeEntity } from './sanitize';
import { sdkTypes } from '@vansite/ts-sharetribe-flex-sdk';
// NOTE: This file imports sanitize.js, which may lead to circular dependency

const { UUID } = sdkTypes;

type UUIDType = InstanceType<typeof UUID>;

// Helper function to extract UUID string from UUID type
const getUuid = (id: UUIDType | undefined): string | null => {
  if (!id) return null;
  return id.uuid;
};

interface ResourceObject {
  id: UUIDType;
  type: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, RelationshipData>;
  [key: string]: unknown;
}

interface RelationshipData {
  data: SingleResourceRef | ResourceRefArray | null;
}

interface SingleResourceRef {
  id: UUIDType;
  type: string;
}

interface ResourceRefArray {
  [index: number]: SingleResourceRef;
  length: number;
}

interface Entities {
  [type: string]: {
    [uuid: string]: ResourceObject;
  };
}

interface ApiResponse {
  data: ResourceObject | ResourceObject[];
  included?: ResourceObject[];
  [key: string]: unknown;
}

interface SanitizeConfig {
  [key: string]: boolean;
}

// Extended type for CurrentUser with email attribute
export interface CurrentUserAttributes extends Record<string, unknown> {
  email?: string;
  profile?: Record<string, unknown>;
}

export interface CurrentUser extends ResourceObject {
  attributes?: CurrentUserAttributes;
  profileImage?: Record<string, unknown>;
}

/**
 * Combine the given relationships objects
 *
 * See: http://jsonapi.org/format/#document-resource-object-relationships
 */
export const combinedRelationships = (
  oldRels: Record<string, unknown> | null,
  newRels: Record<string, unknown> | null
): Record<string, unknown> | null => {
  if (!oldRels && !newRels) {
    // Special case to avoid adding an empty relationships object when
    // none of the resource objects had any relationships.
    return null;
  }
  return { ...oldRels, ...newRels };
};

/**
 * Combine the given resource objects
 *
 * See: http://jsonapi.org/format/#document-resource-objects
 */
export const combinedResourceObjects = (
  oldRes: ResourceObject,
  newRes: ResourceObject
): ResourceObject => {
  const { id, type } = oldRes;
  const oldId = getUuid(id);
  const newId = getUuid(newRes.id);

  if (!oldId || !newId || oldId !== newId || newRes.type !== type) {
    throw new Error('Cannot merge resource objects with different ids or types');
  }

  const attributes = newRes.attributes || oldRes.attributes;
  const attributesOld = oldRes.attributes || {};
  const attributesNew = newRes.attributes || {};
  // Allow (potentially) sparse attributes to update only relevant fields
  const attrs = attributes ? { attributes: { ...attributesOld, ...attributesNew } } : null;
  const relationships = combinedRelationships(
    oldRes.relationships || null,
    newRes.relationships || null
  );
  const rels = relationships ? { relationships } : null;
  return { id, type, ...attrs, ...rels } as ResourceObject;
};

/**
 * Combine the resource objects form the given api response to the
 * existing entities.
 */
export const updatedEntities = (
  oldEntities: Entities,
  apiResponse: ApiResponse,
  sanitizeConfig: SanitizeConfig = {}
): Entities => {
  const { data, included = [] } = apiResponse;
  const objects = (Array.isArray(data) ? data : [data]).concat(included);

  const newEntities = objects.reduce((entities, curr) => {
    const { id, type } = curr as ResourceObject;
    const uuid = getUuid(id);

    if (!uuid) {
      return entities;
    }

    // Some entities (e.g. listing and user) might include extended data,
    // you should check if src/util/sanitize.js needs to be updated.
    const current = sanitizeEntity(curr, sanitizeConfig);

    entities[type] = entities[type] || {};
    const entity = entities[type][uuid];
    entities[type][uuid] = entity
      ? combinedResourceObjects({ ...entity }, current as ResourceObject)
      : (current as ResourceObject);

    return entities;
  }, oldEntities);

  return newEntities;
};

/**
 * Denormalise the entities with the resources from the entities object
 *
 * This function calculates the dernormalised tree structure from the
 * normalised entities object with all the relationships joined in.
 *
 * @param entities entities object in the SDK Redux store
 * @param resources array of objects
 * with id and type
 * @param throwIfNotFound wheather to skip a resource that
 * is not found (false), or to throw an Error (true)
 *
 * @return the given resource objects denormalised that were
 * found in the entities
 */
export const denormalisedEntities = (
  entities: Entities,
  resources: SingleResourceRef[],
  throwIfNotFound = true
): (Record<string, unknown> | null)[] => {
  const denormalised = resources.map(res => {
    const { id, type } = res;
    const uuid = getUuid(id);
    const entityFound = entities[type] && uuid && entities[type][uuid];
    if (!entityFound) {
      if (throwIfNotFound) {
        throw new Error(`Entity with type "${type}" and id "${uuid || id}" not found`);
      }
      return null;
    }
    const entity = entities[type][uuid!];
    const { relationships, ...entityData } = entity;

    if (relationships) {
      // Recursively join in all the relationship entities
      return reduce(
        relationships,
        (ent: Record<string, unknown>, relRef: RelationshipData, relName: string) => {
          // A relationship reference can be either a single object or
          // an array of objects. We want to keep that form in the final
          // result.
          const hasMultipleRefs = Array.isArray(relRef.data);
          const dataLength = hasMultipleRefs ? (relRef.data as SingleResourceRef[]).length : 0;
          const multipleRefsEmpty = hasMultipleRefs && dataLength === 0;
          if (!relRef.data || multipleRefsEmpty) {
            ent[relName] = hasMultipleRefs ? [] : null;
          } else {
            const refs = hasMultipleRefs ? (relRef.data as SingleResourceRef[]) : [relRef.data as SingleResourceRef];

            // If a relationship is not found, an Error should be thrown
            const rels = denormalisedEntities(entities, refs, true);

            ent[relName] = hasMultipleRefs ? rels : rels[0];
          }
          return ent;
        },
        entityData
      );
    }
    return entityData;
  });
  return denormalised.filter((e): e is Record<string, unknown> => e !== null);
};

/**
 * Denormalise the data from the given SDK response
 *
 * @param sdkResponse response object from an SDK call
 *
 * @return entities in the response with relationships
 * denormalised from the included data
 */
export const denormalisedResponseEntities = (
  sdkResponse: { data: ApiResponse }
): Record<string, unknown>[] => {
  const apiResponse = sdkResponse.data;
  const data = apiResponse.data;
  const resources = Array.isArray(data) ? data : [data];

  if (!data || resources.length === 0) {
    return [];
  }

  const entities = updatedEntities({}, apiResponse);
  const denormalised = denormalisedEntities(entities, resources as SingleResourceRef[]);
  return denormalised.filter((e): e is Record<string, unknown> => e !== null);
};

/**
 * Denormalize JSON object.
 * NOTE: Currently, this only handles denormalization of image references
 *
 * @param data from Asset API (e.g. page asset)
 * @param included array of asset references (currently only images supported)
 * @returns deep copy of data with images denormalized into it.
 */
const denormalizeJsonData = (
  data: unknown,
  included: Array<{ id: string | number; type?: string; [key: string]: unknown }>
): unknown => {
  // Handle strings, numbers, booleans, null
  if (data === null || typeof data !== 'object') {
    return data;
  }

  // At this point the data has typeof 'object' (aka Array or Object)
  // Array is the more specific case (of Object)
  if (Array.isArray(data)) {
    const copy = data.map(datum => denormalizeJsonData(datum, included));
    return copy;
  }

  // Generic Objects
  if (typeof data === 'object') {
    const copy: Record<string, unknown> = {};
    Object.entries(data as Record<string, unknown>).forEach(([key, value]) => {
      // Handle denormalization of image reference
      const valueObj = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
      const ref = valueObj && '_ref' in valueObj ? valueObj._ref as Record<string, unknown> : null;
      const hasImageRefAsValue =
        ref?.type === 'imageAsset' && ref?.id;
      // If there is no image included,
      // the _ref might contain parameters for image resolver (Asset Delivery API resolves image URLs on the fly)
      const hasUnresolvedImageRef = ref?.resolver === 'image';

      if (hasImageRefAsValue) {
        const foundRef = included.find(inc => inc.id === ref?.id);
        copy[key] = foundRef;
      } else if (hasUnresolvedImageRef) {
        // Don't add faulty image ref
        // Note: At the time of writing, assets can expose resolver configs,
        //       which we don't want to deal with.
      } else {
        copy[key] = denormalizeJsonData(value, included);
      }
    });
    return copy;
  }

  throw new Error("Unable to traverse data! It's not JSON.");
};

/**
 * Denormalize asset json from Asset API.
 * @param assetJson in format: { data, included }
 * @returns deep copy of asset data with images denormalized into it.
 */
export const denormalizeAssetData = (assetJson: {
  data?: unknown;
  included?: Array<{ id: string | number; type?: string; [key: string]: unknown }>;
}): unknown => {
  const { data, included = [] } = assetJson || {};
  return denormalizeJsonData(data, included);
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param transaction entity object, which is to be ensured against null values
 */
export const ensureTransaction = (
  transaction: Partial<ResourceObject> = {},
  booking: unknown = null,
  listing: unknown = null,
  provider: unknown = null
): Record<string, unknown> => {
  const empty = {
    id: null,
    type: 'transaction',
    attributes: {},
    booking,
    listing,
    provider,
  };
  return { ...empty, ...transaction };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param booking entity object, which is to be ensured against null values
 */
export const ensureBooking = (
  booking: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = { id: null, type: 'booking', attributes: {} };
  return { ...empty, ...booking };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param listing entity object, which is to be ensured against null values
 */
export const ensureListing = (
  listing: Partial<ResourceObject> | Record<string, unknown> = {}
): Record<string, unknown> => {
  const empty = {
    id: null,
    type: 'listing',
    attributes: { publicData: {} },
    images: [],
  };
  return { ...empty, ...listing };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param listing entity object, which is to be ensured against null values
 */
export const ensureOwnListing = (
  listing: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = {
    id: null,
    type: 'ownListing',
    attributes: { publicData: {} },
    images: [],
  };
  return { ...empty, ...listing };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param user entity object, which is to be ensured against null values
 */
export const ensureUser = (
  user: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = { id: null, type: 'user', attributes: { profile: {} } };
  return { ...empty, ...user };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param current user entity object, which is to be ensured against null values
 */
export const ensureCurrentUser = (
  user: Partial<CurrentUser> | null | undefined = {}
): CurrentUser => {
  const emptyUuid = new UUID();
  const empty: CurrentUser = {
    id: emptyUuid,
    type: 'currentUser',
    attributes: { profile: {} },
    profileImage: {}
  };
  return { ...empty, ...(user || {}) } as CurrentUser;
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param time slot entity object, which is to be ensured against null values
 */
export const ensureTimeSlot = (
  timeSlot: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = { id: null, type: 'timeSlot', attributes: {} };
  return { ...empty, ...timeSlot };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param availability exception entity object, which is to be ensured against null values
 */
export const ensureDayAvailabilityPlan = (
  availabilityPlan: Record<string, unknown> = {}
): Record<string, unknown> => {
  const empty = { type: 'availability-plan/day', entries: [] };
  return { ...empty, ...availabilityPlan };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param availability exception entity object, which is to be ensured against null values
 */
export const ensureAvailabilityException = (
  availabilityException: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = { id: null, type: 'availabilityException', attributes: {} };
  return { ...empty, ...availabilityException };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param stripeCustomer entity from API, which is to be ensured against null values
 */
export const ensureStripeCustomer = (
  stripeCustomer: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = { id: null, type: 'stripeCustomer', attributes: {} };
  return { ...empty, ...stripeCustomer };
};

/**
 * Create shell objects to ensure that attributes etc. exists.
 *
 * @param stripeCustomer entity from API, which is to be ensured against null values
 */
export const ensurePaymentMethodCard = (
  stripePaymentMethod: Partial<ResourceObject> = {}
): Record<string, unknown> => {
  const empty = {
    id: null,
    type: 'stripePaymentMethod',
    attributes: { type: 'stripe-payment-method/card', card: {} },
  };
  const cardPaymentMethod = { ...empty, ...stripePaymentMethod };

  if (cardPaymentMethod.attributes?.type !== 'stripe-payment-method/card') {
    throw new Error(`'ensurePaymentMethodCard' got payment method with wrong type.
      'stripe-payment-method/card' was expected, received ${cardPaymentMethod.attributes?.type}`);
  }

  return cardPaymentMethod;
};

/**
 * Get the display name of the given user as string. This function handles
 * missing data (e.g. when the user object is still being downloaded),
 * fully loaded users, as well as banned users.
 *
 * For banned or deleted users, a translated name should be provided.
 *
 * @param user
 * @param defaultUserDisplayName
 *
 * @return display name that can be rendered in the UI
 */
export const userDisplayNameAsString = (
  user: { attributes?: { profile?: { displayName?: string } } } | null,
  defaultUserDisplayName?: string
): string => {
  const displayName = user?.attributes?.profile?.displayName;

  if (displayName) {
    return displayName;
  } else {
    return defaultUserDisplayName || '';
  }
};

/**
 * DEPRECATED: Use userDisplayNameAsString function or UserDisplayName component instead
 *
 * @param user
 * @param bannedUserDisplayName
 *
 * @return display name that can be rendered in the UI
 */
export const userDisplayName = (
  user: { attributes?: { profile?: { displayName?: string } } } | null,
  bannedUserDisplayName?: string
): string => {
  console.warn(
    `Function userDisplayName is deprecated!
User function userDisplayNameAsString or component UserDisplayName instead.`
  );

  return userDisplayNameAsString(user, bannedUserDisplayName);
};

/**
 * Get the abbreviated name of the given user. This function handles
 * missing data (e.g. when the user object is still being downloaded),
 * fully loaded users, as well as banned users.
 *
 * For banned  or deleted users, a default abbreviated name should be provided.
 *
 * @param user
 * @param defaultUserAbbreviatedName
 *
 * @return abbreviated name that can be rendered in the UI
 * (e.g. in Avatar initials)
 */
export const userAbbreviatedName = (
  user: { attributes?: { profile?: { abbreviatedName?: string } } } | null,
  defaultUserAbbreviatedName?: string
): string => {
  const abbreviatedName = user?.attributes?.profile?.abbreviatedName;

  if (abbreviatedName) {
    return abbreviatedName;
  } else {
    return defaultUserAbbreviatedName || '';
  }
};

/**
 * A customizer function to be used with the
 * mergeWith function from lodash.
 *
 * Works like merge in every way exept that on case of
 * an array the old value is completely overridden with
 * the new value.
 *
 * @param objValue Value of current field, denoted by key
 * @param srcValue New value
 * @param key Key of the field currently being merged
 * @param object Target object that is receiving values from source
 * @param source Source object that is merged into object param
 * @param stack Tracks merged values
 *
 * @return New value for objValue if the original is an array,
 * otherwise undefined is returned, which results in mergeWith using the
 * standard merging function
 */
export const overrideArrays = (
  objValue: unknown,
  srcValue: unknown,
  key: string,
  object: Record<string, unknown>,
  source: Record<string, unknown>,
  stack: unknown
): unknown | undefined => {
  if (isArray(objValue)) {
    return srcValue;
  }
};

/**
 * Humanizes a line item code. Strips the "line-item/" namespace
 * definition from the beginnign, replaces dashes with spaces and
 * capitalizes the first character.
 *
 * @param code a line item code
 *
 * @return returns the line item code humanized
 */
export const humanizeLineItemCode = (code: string): string => {
  if (!/^line-item\/.+/.test(code)) {
    throw new Error(`Invalid line item code: ${code}`);
  }
  const lowercase = code.replace(/^line-item\//, '').replace(/-/g, ' ');

  return lowercase.charAt(0).toUpperCase() + lowercase.slice(1);
};
