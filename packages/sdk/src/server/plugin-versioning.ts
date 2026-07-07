/**
 * Plugin Package Versioning and Update Management
 * Public SDK interface for managing plugin versions, pins, and safe updates
 */

export type {
  PluginPackageSource,
  PluginPackageIntegrity,
  PluginUpdatePolicy,
  PluginUpdatePin,
  MigrationReversibility,
  PluginMigrationMetadata,
  PluginPackageLock,
  PluginLockfile,
  PluginUpdatePreflight,
  PluginActivationStage,
  PluginActivationCheckpoint,
  PluginUpdateRecord,
} from '@core/types/plugins';

export {
  isCompatibleWithDevholm,
  isDependencySatisfied,
  checkDependencyCompatibility,
  getMigrationReversibility,
  buildUpdatePreflight,
  findCompatibleVersions,
  findLatestCompatibleVersion,
} from '@core/lib/plugin-versioning.server';

export {
  performSafePluginUpdate,
  PluginSafeActivationEngine,
} from '@core/lib/plugin-safe-activation.server';

export {
  getPluginLock,
  getAllPluginLocks,
  lockPluginVersion,
  getPluginUpdatePin,
  setPluginUpdatePin,
  setPluginUpdatePolicy,
  recordPluginUpdate,
  getPluginUpdateHistory,
  getLastSuccessfulUpdate,
} from '@core/db/plugin-versioning';
