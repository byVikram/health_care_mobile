// plugins/withPhoneHint.js
//
// The native half of the "pick your phone number" sheet (see plugins/phone-hint/*.kt and src/hooks/usePhoneNumberHint.ts), put into the
// Android project at prebuild time (`npx expo prebuild --platform android`, never `--clean`):
//  1. copies the Kotlin file into android/app/src/main/java/<app package>/phonehint/;
//  2. adds the play-services-auth dependency to android/app/build.gradle;
//  3. registers PhoneHintPackage (the JS module `NativeModules.PhoneHint`) in MainApplication.
// Idempotent: running the prebuild twice changes nothing the second time.
const fs = require('fs')
const path = require('path')
const { withAppBuildGradle, withDangerousMod, withMainApplication } = require('expo/config-plugins')

const MARKER = 'withPhoneHint'
const PACKAGE = 'com.karolahealth.app'
// eslint-disable-next-line no-undef
const SOURCE_DIR = path.join(__dirname, 'phone-hint')
const DEPENDENCY = 'com.google.android.gms:play-services-auth:21.3.0'

const withKotlinFiles = (config) =>
	withDangerousMod(config, [
		'android',
		(c) => {
			const target = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'java', ...PACKAGE.split('.'), 'phonehint')
			fs.mkdirSync(target, { recursive: true })
			for (const file of fs.readdirSync(SOURCE_DIR).filter((name) => name.endsWith('.kt'))) {
				fs.copyFileSync(path.join(SOURCE_DIR, file), path.join(target, file))
			}
			return c
		},
	])

const withDependency = (config) =>
	withAppBuildGradle(config, (c) => {
		if (!c.modResults.contents.includes(DEPENDENCY)) {
			c.modResults.contents = c.modResults.contents.replace(
				/dependencies\s*\{/,
				`dependencies {\n    implementation("${DEPENDENCY}") // ${MARKER}`
			)
		}
		return c
	})

const withPackageRegistration = (config) =>
	withMainApplication(config, (c) => {
		let source = c.modResults.contents
		if (source.includes(MARKER)) return c
		const register = `add(${PACKAGE}.phonehint.PhoneHintPackage()) // ${MARKER}`
		if (/PackageList\(this\)\.packages\.apply\s*\{/.test(source)) {
			source = source.replace(/(PackageList\(this\)\.packages\.apply\s*\{)/, `$1\n              ${register}`)
		} else {
			throw new Error(`${MARKER}: could not find PackageList(this).packages.apply { in MainApplication; register PhoneHintPackage by hand.`)
		}
		c.modResults.contents = source
		return c
	})

module.exports = (config) => withPackageRegistration(withDependency(withKotlinFiles(config)))
