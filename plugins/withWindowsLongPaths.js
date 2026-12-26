// plugins/withWindowsLongPaths.js
//
// Lets an Android build finish on Windows, which stops at 260 characters: the native (C++) build of the app's libraries goes
// past that and ninja fails with "Filename longer than 260 characters" or "mkdir(...): No such file or directory".
// Added to android/settings.gradle at prebuild time, and only active when Gradle runs on Windows:
//  1. CMake builds in <drive>:\kh-cxx instead of under node_modules\<library>\android\.cxx (safe to delete at any time);
//  2. the app module is given CMAKE_OBJECT_PATH_MAX=1024, which stops CMake shortening long object file names. The variant
//     argument added here comes after it, so 250 wins.
// Idempotent: running the prebuild twice changes nothing the second time.
const { withSettingsGradle } = require('expo/config-plugins')

const MARKER = '// withWindowsLongPaths'

const BLOCK = `
${MARKER}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
    def shortCxxRoot = new File(settingsDir.toPath().root.toFile(), 'kh-cxx')
    gradle.beforeProject { project ->
        project.afterEvaluate {
            def android = project.extensions.findByName('android')
            if (android != null) {
                android.externalNativeBuild.cmake.buildStagingDirectory =
                    new File(shortCxxRoot, Integer.toHexString(project.path.hashCode()))
            }
        }
        project.pluginManager.withPlugin('com.android.application') {
            def components = project.extensions.getByName('androidComponents')
            components.onVariants(components.selector().all()) { variant ->
                variant.externalNativeBuild?.arguments?.add('-DCMAKE_OBJECT_PATH_MAX=250')
            }
        }
    }
}
`

module.exports = (config) =>
	withSettingsGradle(config, (c) => {
		if (!c.modResults.contents.includes(MARKER)) c.modResults.contents += BLOCK
		return c
	})
